if (require("electron-squirrel-startup")) {
    const { app } = require("electron");
    app.quit();
    process.exit(0);
}

const { app, BrowserWindow, ipcMain, autoUpdater, powerMonitor, session, net, shell, nativeImage } = require("electron");

// Disable Hardware Acceleration to prevent GPU crashes on startup
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('disable-gpu-compositing');
app.commandLine.appendSwitch('disable-gpu-rasterization');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('disable-dev-shm-usage');

const path = require("path");
const fs = require("fs");

// Isolate local dev data from live app data
if (!app.isPackaged) {
    app.setPath('userData', path.join(app.getPath('appData'), app.getName() + '_dev'));
}

// Only one copy per data folder: two copies fight over the SQLite DB and the
// Devstree sign-in session's cache (which makes the sign-in page fail to load).
// Opening the app again just brings the existing window to the front.
if (!app.requestSingleInstanceLock()) {
    app.quit();
    process.exit(0);
}
app.on("second-instance", () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
});
let mainWindow;
let db;
let currentUser = null;

function createWindow() {
    const iconPath = path.join(__dirname, "..", "..", "assets", process.platform === "win32" ? "icon.ico" : "icon.png");
    const appIcon = nativeImage.createFromPath(iconPath);

    mainWindow = new BrowserWindow({
        width: 1180,
        height: 880,
        minWidth: 400,
        minHeight: 520,
        backgroundColor: "#000000", // no white flash before the page paints
        resizable: true,
        ...(appIcon.isEmpty() ? {} : { icon: appIcon }),
        webPreferences: {
            preload: path.join(__dirname, "preload.js"),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false
        }
    });

    // Stay signed in across restarts and days: reopen the dashboard for the
    // remembered account; only show the login screen after an explicit logout.
    mainWindow.loadFile(path.join(__dirname, "..", "renderer", restoreSavedLogin() ? "index.html" : "login.html"));
    mainWindow.setMenu(null);

    // Check right away when the user switches back to the app (throttled).
    mainWindow.on("focus", () => triggerUpdateCheck(false));
}

// The signed-in Timetracker account is remembered in the local session table
// (profile only, never the password). "Logout" clears it via db.clearSession().
const AUTH_USER_KEY = "auth-user";

function restoreSavedLogin() {
    try {
        const saved = db && db.getSession(AUTH_USER_KEY);
        if (saved && saved.uid) {
            currentUser = saved;
            console.log("Restored saved login for:", saved.email);
            onSignedIn();
            return true;
        }
    } catch (e) {
        console.error("Could not restore saved login:", e);
    }
    return false;
}

// Google accounts keep everything on this computer; email accounts also copy
// their activity to the online database.
function isGoogleUser() {
    return !!currentUser && currentUser.provider === "google";
}

function accountIdentities({ employeeId, email } = {}) {
    return [
        employeeId != null && `devstree:${employeeId}`,
        email && `email:${email.toLowerCase()}`
    ].filter(Boolean);
}

function onSignedIn() {
    if (isGoogleUser()) return;
    db.connectOnline();
    // Remember who this uid belongs to, so signing in with Google later finds
    // the same local history.
    db.linkAccount([...accountIdentities(currentUser), ...accountIdentities(getDevstreeAuth() || {})], currentUser.uid);
}

// "Continue with Google" on the login page: one Devstree sign-in opens the app
// and connects the attendance punches.
async function googleLogin() {
    const res = await devstreeLogin();
    if (!res.success) return res;

    const { employeeId, email, name } = res.user;
    const identities = accountIdentities(res.user);
    if (!identities.length) {
        await devstreeLogout();
        return { success: false, error: "Devstree didn't say who you are. Please try again." };
    }

    const [firstName, ...rest] = (name || email || `Employee ${employeeId}`).split(" ");
    currentUser = {
        uid: db.findAccount(identities) || identities[0],
        email: email || "",
        firstName,
        lastName: rest.join(" "),
        provider: "google"
    };
    db.linkAccount(identities, currentUser.uid);
    db.setSession(AUTH_USER_KEY, currentUser);
    openDashboard();
    return { success: true };
}

function openDashboard() {
    mainWindow
        .loadFile(path.join(__dirname, "..", "renderer", "index.html"))
        .catch(err => console.error("Failed to load index.html:", err));
}

ipcMain.on("auth-success", (_, userData) => {
    console.log("Main process received auth-success for:", userData.email);
    console.log("Authenticated UID:", userData.uid);

    currentUser = {
        uid: String(userData.uid),
        email: userData.email || "",
        firstName: userData.firstName || "",
        lastName: userData.lastName || ""
    };
    if (db) {
        db.setSession(AUTH_USER_KEY, currentUser);
        onSignedIn();
    }
    openDashboard();
});


ipcMain.on("request-logout", () => {
    console.log("User logged out");
    currentUser = null;

    // Hard logout: clear session
    if (db) {
        db.clearSession();
    }
    // Don't let the next account inherit this user's Devstree Google session.
    session.fromPartition(DEVSTREE_PARTITION).clearStorageData()
        .catch(err => console.error("Devstree storage clear failed:", err));

    if (mainWindow) {
        mainWindow.loadFile(path.join(__dirname, "..", "renderer", "login.html"));
    }
});

// Auto-update:
//   - Windows: Squirrel downloads updates in the background and installs them
//     when the user clicks "Restart now" (or on the next launch).
//   - Linux / macOS: Electron's built-in updater doesn't support Linux or
//     unsigned macOS builds, so we poll GitHub Releases and show the same
//     in-app banner with a direct download link for the platform package
//     (.deb on Linux, .zip on macOS).
//
// Either way, the dashboard shows a banner (see "update-status" in index.html)
// instead of replacing the window, so a running shift timer is never interrupted.
const GITHUB_REPO = "talhaaa16/timetracker";
const STARTUP_CHECK_MS = 2 * 1000;          // check 2s after launch
const RELEASE_CHECK_MS = 60 * 1000;         // background poll every 60s (ETag-cached on Linux/macOS)
const FOCUS_CHECK_COOLDOWN_MS = 15 * 1000;  // throttle window-focus checks to once per 15s

// status: "idle" | "downloading" | "available" | "ready"
let updateState = { status: "idle", version: null, notes: "", url: null, downloadUrl: null };
let releaseEtag = null;
let releaseCheckInFlight = false;
let lastUpdateCheckAt = 0;

function triggerUpdateCheck(force = false) {
    if (!app.isPackaged || updateState.status !== "idle") return;
    const now = Date.now();
    if (!force && now - lastUpdateCheckAt < FOCUS_CHECK_COOLDOWN_MS) return;
    lastUpdateCheckAt = now;
    if (process.platform === "win32") {
        try { autoUpdater.checkForUpdates(); } catch (e) { console.error("AutoUpdater check error:", e); }
    } else {
        loadReleaseInfo({ notifyIfNewer: true });
    }
}

function sendUpdateState() {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("update-status", updateState);
    }
}

function isNewerVersion(latest, current) {
    const parse = v => String(v || "").replace(/^v/i, "").split("-")[0].split(".").map(n => parseInt(n, 10) || 0);
    const a = parse(latest);
    const b = parse(current);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
        const av = a[i] || 0;
        const bv = b[i] || 0;
        if (av !== bv) return av > bv;
    }
    return false;
}

function isSafeUpdateUrl(url) {
    try {
        const u = new URL(String(url || ""));
        return u.protocol === "https:" && (u.hostname === "github.com" || u.hostname === "objects.githubusercontent.com");
    } catch (_) {
        return false;
    }
}

function pickReleaseAssetUrl(rel) {
    const assets = Array.isArray(rel && rel.assets) ? rel.assets : [];
    const fallback = rel && rel.html_url ? rel.html_url : null;
    if (!assets.length) return fallback;

    const archAliases = {
        x64: ["amd64", "x64", "x86_64"],
        arm64: ["arm64", "aarch64"]
    }[process.arch] || [process.arch];
    const matchesArch = name => archAliases.some(a => name.includes(a));

    let match = null;
    if (process.platform === "linux") {
        match = assets.find(a => /\.deb$/i.test(a.name) && matchesArch(a.name.toLowerCase()))
            || assets.find(a => /linux.*\.zip$/i.test(a.name) && matchesArch(a.name.toLowerCase()))
            || assets.find(a => /\.deb$/i.test(a.name));
    } else if (process.platform === "darwin") {
        match = assets.find(a => /(darwin|mac).*\.zip$/i.test(a.name) && matchesArch(a.name.toLowerCase()))
            || assets.find(a => /\.dmg$/i.test(a.name) && matchesArch(a.name.toLowerCase()));
    }

    const chosen = match && match.browser_download_url;
    return isSafeUpdateUrl(chosen) ? chosen : fallback;
}

// Squirrel.Windows doesn't say which version it found, so read the version
// and release notes from the latest GitHub release. On Linux/macOS this also
// drives the "update available" banner directly.
async function loadReleaseInfo({ notifyIfNewer = false } = {}) {
    if (releaseCheckInFlight) return updateState;
    releaseCheckInFlight = true;
    try {
        const headers = { Accept: "application/vnd.github+json" };
        if (releaseEtag) headers["If-None-Match"] = releaseEtag;

        const res = await net.fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, { headers });
        if (res.status === 304) return updateState;
        if (!res.ok) return updateState;

        const etag = res.headers.get("etag");
        if (etag) releaseEtag = etag;

        const rel = await res.json();
        const version = String(rel.tag_name || "").replace(/^v/i, "");
        if (!version || !isNewerVersion(version, app.getVersion())) return updateState;

        const notes = String(rel.body || "").slice(0, 4000);
        const url = isSafeUpdateUrl(rel.html_url) ? rel.html_url : null;
        const downloadUrl = pickReleaseAssetUrl(rel);
        const changed = updateState.version !== version
            || updateState.notes !== notes
            || updateState.url !== url
            || updateState.downloadUrl !== downloadUrl
            || (notifyIfNewer && updateState.status !== "available");

        updateState.version = version;
        updateState.notes = notes;
        updateState.url = url;
        updateState.downloadUrl = downloadUrl;
        if (notifyIfNewer) updateState.status = "available";
        if (changed) sendUpdateState();
    } catch (err) {
        console.error("Release info fetch failed:", err);
    } finally {
        releaseCheckInFlight = false;
    }
    return updateState;
}

// Dev only:
//   set TT_FAKE_UPDATE=1 && npm start         -> Windows downloading -> ready
//   set TT_FAKE_UPDATE=available && npm start -> Linux/macOS available -> download
if (!app.isPackaged && process.env.TT_FAKE_UPDATE) {
    app.whenReady().then(() => {
        if (process.env.TT_FAKE_UPDATE === "available") {
            setTimeout(() => {
                updateState = {
                    status: "available", version: "9.9.9",
                    url: `https://github.com/${GITHUB_REPO}/releases/latest`,
                    downloadUrl: `https://github.com/${GITHUB_REPO}/releases/latest`,
                    notes: "## What's new\n- Update alerts now work on Linux\n- Click **Download** to get the new package"
                };
                sendUpdateState();
            }, 3000);
        } else {
            setTimeout(() => {
                updateState = {
                    status: "downloading", version: "9.9.9", url: null, downloadUrl: null,
                    notes: "## What's new\n- Updates download in the background\n- **Restart now** or **Later** from the banner"
                };
                sendUpdateState();
            }, 3000);
            setTimeout(() => { updateState.status = "ready"; sendUpdateState(); }, 9000);
        }
    });
}

if (app.isPackaged && process.platform === "win32") {
    const server = "https://update.electronjs.org";
    const feed = `${server}/${GITHUB_REPO}/${process.platform}-${process.arch}/${app.getVersion()}`;

    autoUpdater.setFeedURL({ url: feed });

    // Only check while nothing is in progress: checking again after an update
    // was found makes Squirrel download it again.
    app.on("ready", () => {
        setTimeout(() => triggerUpdateCheck(true), STARTUP_CHECK_MS);
    });

    setInterval(() => triggerUpdateCheck(true), RELEASE_CHECK_MS);

    autoUpdater.on("update-available", () => {
        updateState.status = "downloading";
        sendUpdateState();
        loadReleaseInfo();
    });

    autoUpdater.on("update-downloaded", (_event, _notes, releaseName) => {
        updateState.status = "ready";
        if (!updateState.version && releaseName) {
            updateState.version = String(releaseName).replace(/^v/, "");
        }
        sendUpdateState();
    });

    autoUpdater.on("error", err => {
        console.error("AutoUpdater error:", err);
        // A failed download goes back to idle so the next check retries it.
        if (updateState.status === "downloading") {
            updateState = { status: "idle", version: null, notes: "", url: null, downloadUrl: null };
            sendUpdateState();
        }
    });
} else if (app.isPackaged) {
    app.on("ready", () => {
        setTimeout(() => triggerUpdateCheck(true), STARTUP_CHECK_MS);
    });
    setInterval(() => triggerUpdateCheck(true), RELEASE_CHECK_MS);
}

app.whenReady().then(() => {
    powerMonitor.on("resume", () => triggerUpdateCheck(true));

    db = require("./database.js");

    createWindow();

    ipcMain.handle("get-user-profile", () => currentUser);

    ipcMain.handle("auth-login", async (_, email, password) => {
        return await db.login(email, password);
    });

    ipcMain.handle("auth-signup", async (_, email, password, firstName, lastName) => {
        return await db.signup(email, password, firstName, lastName);
    });

    ipcMain.handle("google-login", () => googleLogin());

    ipcMain.handle("log-event", async (_, name, details) => {
        if (!currentUser || !currentUser.uid) {
            console.warn(
                "log-event called without authenticated user. Local only."
            );
            return db.addLog(name, details, null);
        }

        console.log(
            `Logging event "${name}" for UID: ${currentUser.uid}`
        );

        return db.addLog(name, details, currentUser.uid, !isGoogleUser());
    });

    ipcMain.handle("get-logs", () => {
        if (!currentUser || !currentUser.uid) return [];
        return db.getLogs(currentUser.uid);
    });

    ipcMain.handle("save-session", (_, key, val) =>
        db.setSession(key, val)
    );

    ipcMain.handle("get-session", (_, key) =>
        db.getSession(key)
    );

    ipcMain.handle("clear-data", () => db.clearData());

    // ---- New feature IPC ----
    ipcMain.handle("get-all-logs", () => {
        if (!currentUser || !currentUser.uid) return [];
        return db.getAllLogs(currentUser.uid);
    });

    ipcMain.handle("save-day-summary", (_, date, data) => {
        if (!currentUser || !currentUser.uid) return null;
        return db.saveDaySummary(currentUser.uid, date, data);
    });

    ipcMain.handle("get-day-history", (_, limit) => {
        if (!currentUser || !currentUser.uid) return [];
        return db.getDayHistory(currentUser.uid, limit);
    });

    ipcMain.handle("get-idle-time", () => powerMonitor.getSystemIdleTime());

    ipcMain.handle("set-always-on-top", (_, flag) => {
        if (!mainWindow) return false;
        mainWindow.setAlwaysOnTop(!!flag);
        return mainWindow.isAlwaysOnTop();
    });

    ipcMain.handle("get-update-status", () => updateState);

    ipcMain.handle("check-for-updates", async () => {
        if (process.platform === "win32") {
            if (app.isPackaged && updateState.status === "idle") autoUpdater.checkForUpdates();
            return updateState;
        }
        return loadReleaseInfo({ notifyIfNewer: true });
    });

    ipcMain.handle("open-update-download", async () => {
        const target = [updateState.downloadUrl, updateState.url].find(isSafeUpdateUrl)
            || `https://github.com/${GITHUB_REPO}/releases/latest`;
        await shell.openExternal(target);
        return true;
    });

    ipcMain.on("restart-app", () => {
        if (process.platform === "win32" && updateState.status === "ready") {
            autoUpdater.quitAndInstall();
        }
    });

    registerDevstreeIpc();
});

// ==================== DEVSTREE ATTENDANCE (Google sign-in) ====================
// Devstree Resource Management only issues API tokens through its own
// "Continue with Google" flow (POST /auth/google with a Google ID token minted
// for *their* OAuth client). That client only trusts its own web origin, so we
// open the real sign-in page in a dedicated window, let the user sign in with
// their @devstree Google account, and read the resulting token from the page's
// storage. API calls are then made from the main process with that token.
const DEVSTREE_WEB = "https://resource-management.devstree.in";
const DEVSTREE_API = "https://api-resource-management.devstree.in/api/v1";
const DEVSTREE_PARTITION = "persist:devstree";
const DEVSTREE_AUTH_KEY = "devstree-auth";
// Google refuses sign-in from user agents that advertise "Electron".
const CHROME_UA = () =>
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`;

let devstreeLoginWindow = null;

// Runs inside the Devstree web page; returns what its auth store holds.
const READ_DEVSTREE_AUTH = `(() => {
    try {
        const raw = localStorage.getItem('auth-storage');
        const st = raw ? (JSON.parse(raw).state || {}) : {};
        const u = st.user || {};
        const inner = u.user || {};
        const token = u.token || st.token || null;
        if (!token || !st.isAuthenticated) return null;
        return {
            token,
            employeeId: inner.id ?? u.user_id ?? u.id ?? null,
            name: [inner.firstName || inner.first_name, inner.lastName || inner.last_name].filter(Boolean).join(' ') || inner.name || inner.fullName || null,
            email: inner.email || u.email || null,
            employeeCode: inner.employeeCode || inner.employee_code || null
        };
    } catch (e) { return null; }
})()`;

function getDevstreeAuth() {
    return db ? db.getSession(DEVSTREE_AUTH_KEY) : null;
}

function devstreeLogin() {
    if (devstreeLoginWindow && !devstreeLoginWindow.isDestroyed()) {
        devstreeLoginWindow.focus();
        return Promise.resolve({ success: false, error: "Sign-in window already open" });
    }

    const ses = session.fromPartition(DEVSTREE_PARTITION);
    ses.setUserAgent(CHROME_UA());

    return new Promise(resolve => {
        let settled = false;
        let poll = null;
        const finish = result => {
            if (settled) return;
            settled = true;
            clearInterval(poll);
            if (devstreeLoginWindow && !devstreeLoginWindow.isDestroyed()) devstreeLoginWindow.close();
            devstreeLoginWindow = null;
            resolve(result);
        };

        // sandbox is off because the sandboxed renderer crashes on start in the
        // installed (packaged) Windows build (exit 0x80000003 -> the page load
        // reports ERR_FAILED). The page still gets no Node access: context
        // isolation on, node integration off, no preload, and navigation is
        // limited to Devstree/Google below.
        const signInPrefs = { partition: DEVSTREE_PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: false };
        const isAllowedSignInUrl = url => /^https:\/\/([a-z0-9-]+\.)*(google\.com|gstatic\.com|devstree\.in)\//i.test(url);
        const lockNavigation = contents => contents.on("will-navigate", (event, url) => {
            if (!isAllowedSignInUrl(url)) event.preventDefault();
        });

        devstreeLoginWindow = new BrowserWindow({
            width: 520,
            height: 720,
            parent: mainWindow || undefined,
            modal: false,
            title: "Sign in to Devstree",
            autoHideMenuBar: true,
            webPreferences: signInPrefs
        });
        const win = devstreeLoginWindow;
        lockNavigation(win.webContents);

        // Google's sign-in popup must stay in this session (same UA/cookies).
        win.webContents.setWindowOpenHandler(({ url }) => {
            if (!isAllowedSignInUrl(url)) return { action: "deny" };
            return {
                action: "allow",
                overrideBrowserWindowOptions: {
                    parent: win,
                    width: 500,
                    height: 650,
                    autoHideMenuBar: true,
                    webPreferences: signInPrefs
                }
            };
        });
        win.webContents.on("did-create-window", popup => lockNavigation(popup.webContents));

        win.on("closed", () => finish({ success: false, error: "Sign-in cancelled" }));

        poll = setInterval(async () => {
            if (win.isDestroyed()) return;
            try {
                const auth = await win.webContents.executeJavaScript(READ_DEVSTREE_AUTH, true);
                if (auth && auth.token) {
                    const saved = { ...auth, signedInAt: new Date().toISOString() };
                    db.setSession(DEVSTREE_AUTH_KEY, saved);
                    if (currentUser) onSignedIn();
                    finish({ success: true, user: publicDevstreeUser(saved) });
                }
            } catch (_) { /* page navigating; try again next tick */ }
        }, 1000);

        // A one-off network/cache failure shouldn't end the sign-in: clear this
        // session's HTTP cache and retry once before reporting an error.
        const signInUrl = `${DEVSTREE_WEB}/sign-in`;
        const load = () => win.loadURL(signInUrl, { userAgent: CHROME_UA() });
        load().catch(async err => {
            if (settled || win.isDestroyed()) return;
            if (err.code === "ERR_ABORTED") return; // page navigated on its own; not a failure
            console.warn("Devstree sign-in load failed, retrying:", err.code, err.message);
            try { await ses.clearCache(); } catch (_) { /* ignore */ }
            if (settled || win.isDestroyed()) return;
            load().catch(err2 => {
                if (err2.code === "ERR_ABORTED") return;
                finish({
                    success: false,
                    error: `Could not open the Devstree sign-in page (${err2.code || err2.message}). ` +
                        "Check your internet connection and make sure only one Timetracker window is open, then try again."
                });
            });
        });
    });
}

function publicDevstreeUser(auth) {
    if (!auth) return null;
    const { token, ...rest } = auth; // never hand the token to the renderer
    return rest;
}

async function devstreeLogout() {
    db.setSession(DEVSTREE_AUTH_KEY, null);
    try {
        await session.fromPartition(DEVSTREE_PARTITION).clearStorageData();
    } catch (e) {
        console.error("Devstree storage clear failed:", e);
    }
    return { success: true };
}

// Authenticated GET against the Devstree API; unwraps { statusCode, message, data }.
async function devstreeGet(pathname, query = {}) {
    const auth = getDevstreeAuth();
    if (!auth || !auth.token) return { success: false, status: 401, error: "Not signed in" };

    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
        if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    }
    const qs = params.toString();

    try {
        const res = await fetch(`${DEVSTREE_API}${pathname}${qs ? "?" + qs : ""}`, {
            headers: { Authorization: `Bearer ${auth.token}`, Accept: "application/json" }
        });
        const body = await res.json().catch(() => null);
        if (res.status === 401) {
            // Token expired/revoked: force a fresh Google sign-in. The web
            // page's storage still holds the dead token, so wipe it too or the
            // next sign-in would capture it again instantly.
            await devstreeLogout();
            return { success: false, status: 401, error: "Session expired. Please sign in with Google again." };
        }
        if (!res.ok) {
            const msg = body && (Array.isArray(body.messages) ? body.messages.join(", ") : (body.message || body.error));
            return { success: false, status: res.status, error: msg || `HTTP ${res.status}` };
        }
        return { success: true, data: body && body.data !== undefined ? body.data : body };
    } catch (e) {
        return { success: false, status: 0, error: "Network error: " + e.message };
    }
}

// target: undefined (signed-in user), an employee id, or { employeeId } / { search }.
// The server only returns rows the caller's Devstree role is allowed to see.
function devstreeFetchAttendance(date, target) {
    const auth = getDevstreeAuth() || {};
    const t = target && typeof target === "object" ? target : { employeeId: target };
    if (t.search) return devstreeGet("/attendance/live", { date, search: t.search });
    return devstreeGet("/attendance/live", { date, employeeId: t.employeeId || auth.employeeId });
}

function normalizeDevstreeEmployees(data) {
    const raw = Array.isArray(data) ? data
        : (data && Array.isArray(data.data) ? data.data
            : (data && Array.isArray(data.rows) ? data.rows : []));
    return raw.map(e => {
        const emp = e.employee || {};
        const id = emp.id ?? e.employeeId ?? e.id ?? null;
        const code = e.employeeCode || emp.employeeCode || e.code || null;
        const name = e.employeeName || e.fullName || e.name || emp.fullName || emp.name
            || `${e.firstName || emp.firstName || ""} ${e.lastName || emp.lastName || ""}`.trim();
        return { id, code, name: name || code || String(id), email: e.email || emp.email || null };
    }).filter(e => e.id != null || e.code);
}

// Admin picker list first (has ids); if the role can't use it, fall back to
// /attendance/employees (name + code only, scoped to what the role may see).
async function devstreeFetchEmployees() {
    let res = await devstreeGet("/attendance/punchin-employees");
    if (!res.success && res.status === 403) res = await devstreeGet("/attendance/employees");
    if (!res.success) return res;
    return { success: true, data: normalizeDevstreeEmployees(res.data) };
}

function registerDevstreeIpc() {
    ipcMain.handle("devstree-status", () => {
        const auth = getDevstreeAuth();
        return auth && auth.token ? { signedIn: true, user: publicDevstreeUser(auth) } : { signedIn: false };
    });
    ipcMain.handle("devstree-login", () => devstreeLogin());
    ipcMain.handle("devstree-logout", () => devstreeLogout());
    ipcMain.handle("devstree-attendance", (_, date, target) => devstreeFetchAttendance(date, target));
    ipcMain.handle("devstree-employees", () => devstreeFetchEmployees());
}


app.on("window-all-closed", () => {
    if (process.platform !== "darwin") {
        app.quit();
    }
});

// macOS: clicking the Dock icon with no open windows reopens the app window.
app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && db) {
        currentUser = null;
        createWindow();
    }
});
