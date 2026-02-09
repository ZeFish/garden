import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import enquirer from "enquirer";
const { prompt } = enquirer;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Template location relative to this file
// src/commands/create-folio.js -> ../../templates/folio
const TEMPLATE_DIR = path.resolve(__dirname, "../../templates/folio");

function copyRecursive(src, dest, transform = null) {
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach((child) => {
      copyRecursive(path.join(src, child), path.join(dest, child), transform);
    });
  } else {
    if (path.basename(src) === ".gitkeep") return;

    let content = fs.readFileSync(src);
    if (
      transform &&
      (src.endsWith(".js") ||
        src.endsWith(".ts") ||
        src.endsWith(".astro") ||
        src.endsWith(".json") ||
        src.endsWith(".md"))
    ) {
      let text = content.toString("utf-8");
      text = transform(text);
      fs.writeFileSync(dest, text);
    } else {
      fs.copyFileSync(src, dest);
    }
  }
}

/**
 * Scout: Looks for the declared garden bed in astro.config.mjs or astro.config.js
 */
function getFolioDirectory(cwd) {
  const configs = ["astro.config.mjs", "astro.config.js"];

  for (const file of configs) {
    const configPath = path.join(cwd, file);
    if (fs.existsSync(configPath)) {
      try {
        const content = fs.readFileSync(configPath, "utf-8");
        const match = content.match(/folioFolder:\s*["']([^"']+)["']/);
        if (match && match[1]) return match[1];
      } catch (err) {}
    }
  }

  return "src/folios"; // Standard default
}

export async function createFolio(args) {
  const cwd = process.cwd();

  // 1. Locate Garden
  const foliosRelPath = getFolioDirectory(cwd);
  const absoluteFoliosDir = path.join(cwd, foliosRelPath);
  let foliosDir = absoluteFoliosDir;

  if (!fs.existsSync(absoluteFoliosDir)) {
    console.warn(`⚠️  Folios folder not found at: ${foliosRelPath}`);
    try {
      const response = await prompt({
        type: "input",
        name: "path",
        message: "Where is your folios folder located?",
        initial: fs.existsSync(path.join(cwd, "folios"))
          ? "folios"
          : "src/folios",
      });
      foliosDir = path.join(cwd, response.path);
      if (!fs.existsSync(foliosDir)) {
        fs.mkdirSync(foliosDir, { recursive: true });
      }
    } catch (error) {
      process.exit(0);
    }
  }

  // 2. Name Folio
  let folioName = args[0];
  if (!folioName) {
    try {
      const response = await prompt({
        type: "input",
        name: "name",
        message: "Name of the new folio?",
      });
      folioName = response.name;
    } catch (error) {
      process.exit(0);
    }
  }

  const cleanId = folioName.toLowerCase().replace(/[^a-z0-9-]/g, "-");
  const targetDir = path.join(foliosDir, cleanId);

  if (fs.existsSync(targetDir)) {
    console.error(`❌ Folio "${cleanId}" already exists.`);
    process.exit(1);
  }

  console.log(
    `🌱 Planting Folio: "${cleanId}" in "${path.relative(cwd, foliosDir)}"...`,
  );

  // 3. Scaffold using Template
  const hydration = (text) => {
    return text
      .replace(/\{\{id\}\}/g, cleanId)
      .replace(/\{\{name\}\}/g, folioName);
  };

  copyRecursive(TEMPLATE_DIR, targetDir, hydration);

  const relativePath = path.relative(process.cwd(), targetDir);
  console.log(`
✅  **Folio Planted!** ::📖::

Location: ${relativePath}
Manifest: ${path.join(relativePath, "index.folio.js")}

**Next Steps:**
1. Check ${path.join(relativePath, "index.folio.js")} to configure your folio.
2. If you added routes, create .astro files in ${path.join(relativePath, "routes")}.
3. Restart your dev server to see the changes.
`);
}
