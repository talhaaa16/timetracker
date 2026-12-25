const Database = require("better-sqlite3");
const path = require("path");
const { app } = require("electron");
const { MongoClient, ObjectId } = require("mongodb");
const bcrypt = require("bcryptjs");
const ROOT_DIR = path.join(__dirname, "..", "..");
require("dotenv").config({ path: path.join(ROOT_DIR, ".env") });

let mongoDb = null;
let mongoConnecting = null;

// Production builds read the (restricted) database URL from app-config.json,
// which is bundled with the app. Secrets like GITHUB_TOKEN never ship.
function readAppConfig() {
    try {
        return JSON.parse(require("fs").readFileSync(path.join(ROOT_DIR, "app-config.json"), "utf8"));
    } catch (e) {
        return {};
    }
}

const mongoUrl = readAppConfig().mongodbUrl || process.env.MONGODB_CLUSTER_URL;

// Connects on first use, so people who sign in with Google never touch the
// online database. Resolves to null when it can't be reached; the next call
// tries again.
function connectOnline() {
    if (mongoDb || !mongoUrl) return Promise.resolve(mongoDb);
    if (!mongoConnecting) {
        const client = new MongoClient(mongoUrl, { serverSelectionTimeoutMS: 10000 });
        mongoConnecting = client.connect()
            .then(() => {
                mongoDb = client.db("timetracker");
                console.log("✔ Connected to MongoDB successfully");
                return mongoDb;
            })
            .catch(err => {
                console.error("❌ MongoDB connection failed:", err.message);
                client.close().catch(() => { });
                return null;
            })
            .finally(() => { mongoConnecting = null; });
    }
    return mongoConnecting;
}

let dbPath;
try {
  dbPath = path.join(app.getPath("userData"), "punch_clock.db");
} catch (e) {
  dbPath = "punch_clock.db";
}

const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uid TEXT,
    event_name TEXT,
    details TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS session (
    key TEXT PRIMARY KEY,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS day_history (
    uid TEXT NOT NULL,
    date TEXT NOT NULL,
    data TEXT,
    updated_at TEXT,
    PRIMARY KEY (uid, date)
  );

  CREATE TABLE IF NOT EXISTS accounts (
    identity TEXT PRIMARY KEY,
    uid TEXT NOT NULL
  );
`);

// Safely add uid column for existing users (will throw if it already exists, which is fine)
try {
  db.prepare("ALTER TABLE logs ADD COLUMN uid TEXT").run();
} catch (e) {
  // column exists
}

module.exports = {
  connectOnline,

  // Which local uid belongs to an identity ("email:…" or "devstree:…"). Kept
  // outside the session table so it survives logout: someone who used email
  // login before still finds their history after switching to Google.
  linkAccount: (identities, uid) => {
    const stmt = db.prepare("INSERT OR IGNORE INTO accounts (identity, uid) VALUES (?, ?)");
    identities.forEach(identity => stmt.run(identity, uid));
  },

  findAccount: (identities) => {
    const stmt = db.prepare("SELECT uid FROM accounts WHERE identity = ?");
    for (const identity of identities) {
      const row = stmt.get(identity);
      if (row) return row.uid;
    }
    return null;
  },

  login: async (email, password) => {
      await connectOnline();
      if (!mongoDb) return { success: false, error: "MongoDB not connected" };
      const user = await mongoDb.collection("users").findOne({ email });
      if (!user) return { success: false, error: "User not found" };
      
      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) return { success: false, error: "Invalid password" };
      
      return {
          success: true,
          userData: {
              uid: user._id.toString(),
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName
          }
      };
  },

  signup: async (email, password, firstName, lastName) => {
      await connectOnline();
      if (!mongoDb) return { success: false, error: "MongoDB not connected" };
      
      const existing = await mongoDb.collection("users").findOne({ email });
      if (existing) return { success: false, error: "Email already exists" };
      
      const hashedPassword = await bcrypt.hash(password, 10);
      const result = await mongoDb.collection("users").insertOne({
          email,
          password: hashedPassword,
          firstName,
          lastName,
          createdAt: new Date()
      });
      
      return {
          success: true,
          userData: {
              uid: result.insertedId.toString(),
              email,
              firstName,
              lastName
          }
      };
  },

  // online: false keeps the entry on this computer only.
  addLog: async (name, details = "", uid = null, online = true) => {
    const isoTimestamp = new Date().toISOString();

    const stmt = db.prepare(
      "INSERT INTO logs (uid, event_name, details, timestamp) VALUES (?, ?, ?, ?)"
    );
    const info = stmt.run(uid, name, details, isoTimestamp);

    if (!online) return { id: info.lastInsertRowid, timestamp: isoTimestamp };

    if (uid && mongoDb) {
      try {
        await mongoDb.collection("logs").insertOne({
            uid: uid,
            event_name: name,
            details: details,
            timestamp: new Date()
        });
        console.log("✔ Log synced to MongoDB");
      } catch (err) {
        console.error("❌ MongoDB sync failed:", err.message);
      }
    } else {
      console.warn("⚠ No UID or MongoDB not connected, sync skipped");
    }

    return { id: info.lastInsertRowid, timestamp: isoTimestamp };
  },

  getLogs: (uid) => {
    return db
      .prepare("SELECT * FROM logs WHERE uid = ? ORDER BY id DESC LIMIT 100")
      .all(uid);
  },

  getAllLogs: (uid) => {
    return db
      .prepare("SELECT * FROM logs WHERE uid = ? ORDER BY id DESC")
      .all(uid);
  },

  // Per-user daily summaries (used by Insights). Kept separate from the
  // session table so history survives logout.
  saveDaySummary: (uid, date, data) => {
    return db
      .prepare("INSERT OR REPLACE INTO day_history (uid, date, data, updated_at) VALUES (?, ?, ?, ?)")
      .run(uid || "local", date, JSON.stringify(data), new Date().toISOString());
  },

  getDayHistory: (uid, limit = 60) => {
    return db
      .prepare("SELECT date, data FROM day_history WHERE uid = ? ORDER BY date DESC LIMIT ?")
      .all(uid || "local", limit)
      .map(row => ({ date: row.date, ...JSON.parse(row.data) }));
  },

  setSession: (key, val) => {
    return db
      .prepare("INSERT OR REPLACE INTO session (key, value) VALUES (?, ?)")
      .run(key, JSON.stringify(val));
  },

  getSession: (key) => {
    const row = db
      .prepare("SELECT value FROM session WHERE key = ?")
      .get(key);
    return row ? JSON.parse(row.value) : null;
  },

  clearData: () => {
    db.prepare("DELETE FROM logs").run();
    db.prepare("DELETE FROM session").run();
    db.prepare("DELETE FROM day_history").run();
    db.prepare("DELETE FROM accounts").run();
    db.prepare("VACUUM").run();
  },

  clearSession: () => {
    db.prepare("DELETE FROM session").run();
  },
};
