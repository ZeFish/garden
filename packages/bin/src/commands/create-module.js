import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import enquirer from "enquirer";
const { prompt } = enquirer;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// src/commands/create-module.js -> ../../templates/plugin
const TEMPLATE_DIR = path.resolve(__dirname, "../../templates/plugin");

function copyRecursive(src, dest, transform = null) {
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      copyRecursive(path.join(src, child), path.join(dest, child), transform);
    }
    return;
  }
  // .gitkeep only exists to keep empty dirs in git; don't scaffold it.
  if (path.basename(src) === ".gitkeep") return;

  const isText = /\.(js|ts|mjs|cjs|astro|svelte|json|md|scss|css|txt)$/.test(src);
  if (transform && isText) {
    fs.writeFileSync(dest, transform(fs.readFileSync(src, "utf-8")));
  } else {
    fs.copyFileSync(src, dest);
  }
}

/**
 * Find the garden's module folder. Standard defaults to `modules`, but an app
 * may override it via `moduleFolder: "..."` in its Astro config.
 */
function getModuleFolder(cwd) {
  for (const file of ["astro.config.mjs", "astro.config.js", "astro.config.ts"]) {
    const configPath = path.join(cwd, file);
    if (!fs.existsSync(configPath)) continue;
    try {
      const content = fs.readFileSync(configPath, "utf-8");
      const match = content.match(/moduleFolder:\s*["']([^"']+)["']/);
      if (match?.[1]) return match[1];
    } catch {
      /* fall through to default */
    }
  }
  return "modules"; // Standard default
}

export async function createModule(args) {
  const cwd = process.cwd();

  // 1. Locate the garden's module folder.
  const moduleRel = getModuleFolder(cwd);
  let moduleDir = path.join(cwd, moduleRel);

  if (!fs.existsSync(moduleDir)) {
    console.warn(`⚠️  Module folder not found at: ${moduleRel}`);
    try {
      const response = await prompt({
        type: "input",
        name: "path",
        message: "Where should modules live?",
        initial: moduleRel,
      });
      moduleDir = path.join(cwd, response.path);
    } catch {
      process.exit(0);
    }
    fs.mkdirSync(moduleDir, { recursive: true });
  }

  // 2. Name the module.
  let moduleName = args[0];
  if (!moduleName) {
    try {
      const response = await prompt({
        type: "input",
        name: "name",
        message: "Name of the new module?",
      });
      moduleName = response.name;
    } catch {
      process.exit(0);
    }
  }

  const cleanId = moduleName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!cleanId) {
    console.error(`❌ "${moduleName}" is not a usable module name.`);
    process.exit(1);
  }

  const targetDir = path.join(moduleDir, cleanId);
  if (fs.existsSync(targetDir)) {
    console.error(`❌ Module "${cleanId}" already exists.`);
    process.exit(1);
  }

  console.log(
    `🌱 Scaffolding module "${cleanId}" in ${path.relative(cwd, moduleDir)}/ ...`,
  );

  // 3. Scaffold from template, hydrating placeholders.
  const hydrate = (text) =>
    text.replace(/\{\{id\}\}/g, cleanId).replace(/\{\{name\}\}/g, moduleName);
  copyRecursive(TEMPLATE_DIR, targetDir, hydrate);

  const rel = path.relative(cwd, targetDir);
  console.log(`
✅  Module scaffolded — ${cleanId}

    ${path.join(rel, "index.module.js")}

Uncomment a hook or route in the manifest, then restart the dev server.
`);
}
