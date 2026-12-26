const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ejs = require("ejs");

const rootDir = path.resolve(__dirname, "..");

function collectFiles(dir, ext, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".git") continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, ext, results);
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      results.push(fullPath);
    }
  }
  return results;
}

function checkJsSyntax(files) {
  for (const file of files) {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  }
  console.log(`✅ JS syntax check passed (${files.length} files)`);
}

function checkEjsTemplates(files) {
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    ejs.compile(source, { filename: file });
  }
  console.log(`✅ EJS template compile check passed (${files.length} files)`);
}

function checkModuleLoads() {
  process.env.CLOUD_NAME = process.env.CLOUD_NAME || "ci-placeholder";
  process.env.CLOUD_API_KEY = process.env.CLOUD_API_KEY || "ci-placeholder";
  process.env.CLOUD_API_SECRET = process.env.CLOUD_API_SECRET || "ci-placeholder";

  const modules = [
    "middleware.js",
    "cloudConfig.js",
    "galleryCloudinary.js",
    "config/passport.js",
    "utils/sessionStore.js",
    "utils/bootstrap.js",
    "utils/cloudinaryHelper.js",
    "models/unit.js",
    "models/notice.js",
    "models/session.js",
    "models/admin.js",
    "models/cadet.js",
    "models/eventsReport.js",
    "models/gallery.js",
    "models/studyDocument.js",
    "routes/saas.js",
    "routes/unitPortal.js",
    "routes/cadet_CRUD.js",
    "routes/notice_CRUD.js",
    "routes/eventReport_CRUD.js",
    "routes/gallery_CRUD.js",
    "routes/studyDocs_CRUD.js",
  ];

  const passport = require("passport");
  for (const mod of modules) {
    const loaded = require(path.join(rootDir, mod));
    if (mod === "config/passport.js") {
      loaded(passport);
    }
  }
  console.log(`✅ Module load check passed (${modules.length} modules)`);
}

try {
  const jsFiles = collectFiles(rootDir, ".js");
  const ejsFiles = collectFiles(path.join(rootDir, "views"), ".ejs");

  checkJsSyntax(jsFiles);
  checkEjsTemplates(ejsFiles);
  checkModuleLoads();
} catch (err) {
  console.error("❌ CI check failed:", err.stderr ? err.stderr.toString() : err.message);
  process.exit(1);
}
