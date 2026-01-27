import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";
import Log from "@stnd/log";

const log = Log({ scope: "version-injector" });

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

// Read package.json
const pkg = JSON.parse(
  fs.readFileSync(path.join(projectRoot, "package.json"), "utf-8"),
);

const version = pkg.version;

// Placeholder to replace
const placeholder = "@VERSION_PLACEHOLDER@";

// Get all files in dist/ directory
const distDir = path.join(projectRoot, "lib");

if (!fs.existsSync(distDir)) {
  log.error(`lib/ directory not found at ${distDir}`);
  process.exit(1);
}

const files = fs.readdirSync(distDir).filter((file) => {
  const filePath = path.join(distDir, file);
  return fs.statSync(filePath).isFile(); // Only process files, not directories
});

if (files.length === 0) {
  log.warn("No files found in lib/ directory");
  process.exit(0);
}

let replacedCount = 0;
let skippedCount = 0;
let notFoundCount = 0;

for (const file of files) {
  const filePath = path.join(distDir, file);

  try {
    let content = fs.readFileSync(filePath, "utf-8");

    // Check if placeholder exists
    if (content.includes(placeholder)) {
      // Replace placeholder with version info
      content = content.replace(new RegExp(placeholder, "g"), versionString);
      fs.writeFileSync(filePath, content, "utf-8");
      log.success(`${file} (placeholder replaced)`);
      replacedCount++;
    } else {
      log.warn(`${file} (placeholder not found, skipped)`);
      skippedCount++;
    }
  } catch (error) {
    log.error(`${file} (error: ${error.message})`);
    notFoundCount++;
  }
}

log.info(`Version ${version} injected into dist files`);
log.info(`  - Replaced: ${replacedCount}`);
log.info(`  - Skipped: ${skippedCount}`);
log.info(`  - Errors: ${notFoundCount}`);
