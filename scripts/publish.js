// Safe release script: `npm run publish`
//
// 1. Requires app-config.json (restricted MongoDB URL that ships with the app).
// 2. Gets a GitHub token from the `gh` CLI (no secrets needed in env files).
// 3. Builds a dry run, verifies no env/secret files are inside app.asar,
//    and only then uploads the draft release.

const { execSync, spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const pkg = require(path.join(root, "package.json"));
const forgeCli = path.join(root, "node_modules", "@electron-forge", "cli", "dist", "electron-forge.js");

function fail(message) {
    console.error(`\n✖ ${message}\n`);
    process.exit(1);
}

// ---- 1. App config ----
let config;
try {
    config = JSON.parse(fs.readFileSync(path.join(root, "app-config.json"), "utf8"));
} catch (e) {
    fail("app-config.json is missing or invalid. Copy app-config.example.json to app-config.json and set the restricted MongoDB URL.");
}
if (!/^mongodb(\+srv)?:\/\//.test(config.mongodbUrl || "") || config.mongodbUrl.includes("<")) {
    fail("app-config.json: \"mongodbUrl\" must be a real mongodb:// or mongodb+srv:// connection string.");
}
console.log("✔ app-config.json found");

// ---- 2. GitHub token ----
const owner = pkg.config.forge.publishers[0].config.repository.owner;
let token = process.env.GITHUB_TOKEN;
if (!token) {
    try {
        token = execSync(`gh auth token -u ${owner}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    } catch (e) { /* handled below */ }
}
if (!token) fail(`No GitHub token. Run "gh auth login" and sign in as ${owner}.`);
console.log(`✔ GitHub token from gh (${owner})`);

const env = { ...process.env, GITHUB_TOKEN: token };
const forge = (args) => {
    const r = spawnSync(process.execPath, [forgeCli, ...args], { cwd: root, stdio: "inherit", env });
    if (r.status !== 0) fail(`electron-forge ${args.join(" ")} failed`);
};

// Optional target arch, e.g. `npm run publish -- --arch=x64` (used by CI to
// build Intel Macs on Apple Silicon runners). Defaults to this machine's arch.
const archArg = process.argv.slice(2).find(a => /^--arch=/.test(a));
const arch = archArg ? archArg.split("=")[1] : process.arch;
const archArgs = archArg ? [archArg] : [];

// ---- 3. Build, verify, publish ----
forge(["publish", "--dry-run", ...archArgs]);

const outDir = path.join(root, "out", `${pkg.name}-${process.platform}-${arch}`);
const asarPath = process.platform === "darwin"
    ? path.join(outDir, `${pkg.productName || pkg.name}.app`, "Contents", "Resources", "app.asar")
    : path.join(outDir, "resources", "app.asar");
if (!fs.existsSync(asarPath)) fail(`Built package not found at ${asarPath}`);
const entries = require("@electron/asar").listPackage(asarPath).map(p => p.replace(/\\/g, "/"));
const leaked = entries.filter(p => /^\/\.env/i.test(p) || /^\/backend\//.test(p));
if (leaked.length) fail(`Refusing to publish — secret files are inside the package: ${leaked.join(", ")}`);
if (!entries.includes("/app-config.json")) fail("app-config.json is not inside the package.");
console.log("✔ Package verified: no env files, app-config.json included");

forge(["publish", "--from-dry-run"]);
console.log(`\n✔ Draft release v${pkg.version} uploaded. Publish it on GitHub when ready.`);
