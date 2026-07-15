import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import enquirer from "enquirer";
const { prompt } = enquirer;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// src/commands/create-garden.js -> ../../templates/garden
const TEMPLATE_DIR = path.resolve(__dirname, "../../templates/garden");

// Never copy build artifacts or local dev state into a fresh garden.
const IGNORE = new Set([
  "node_modules",
  ".astro",
  ".turbo",
  ".git",
  "dist",
  ".DS_Store",
]);

/**
 * Copy a template tree, skipping IGNORE entries and applying an optional
 * text transform (for `{{PROJECT_NAME}}`-style placeholders).
 */
function copyRecursive(src, dest, transform = null) {
  const stats = fs.statSync(src);
  if (stats.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const child of fs.readdirSync(src)) {
      if (IGNORE.has(child)) continue;
      copyRecursive(path.join(src, child), path.join(dest, child), transform);
    }
    return;
  }

  const isText = /\.(js|ts|mjs|cjs|astro|svelte|json|md|scss|css|txt)$/.test(src);
  if (transform && isText) {
    const text = transform(fs.readFileSync(src, "utf-8"));
    fs.writeFileSync(dest, text);
  } else {
    fs.copyFileSync(src, dest);
  }
}

export async function createGarden(args) {
  let projectName = args[0];

  if (!projectName) {
    try {
      const response = await prompt({
        type: "input",
        name: "name",
        message: "Name of your new garden?",
        initial: "my-garden",
      });
      projectName = response.name;
    } catch {
      process.exit(0);
    }
  }

  // Directory-safe name for scaffolding; keep the raw name for display/title.
  const cleanName = projectName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!cleanName) {
    console.error(`❌ "${projectName}" is not a usable project name.`);
    process.exit(1);
  }

  const targetDir = path.resolve(process.cwd(), cleanName);
  if (fs.existsSync(targetDir)) {
    console.error(`❌ Directory "${cleanName}" already exists.`);
    process.exit(1);
  }

  console.log(`🌱 Growing garden in: ${cleanName} ...`);

  // 1. Copy template, hydrating placeholders.
  const hydrate = (text) => text.replace(/\{\{PROJECT_NAME\}\}/g, cleanName);
  copyRecursive(TEMPLATE_DIR, targetDir, hydrate);

  // 2. Write .gitignore (npm strips committed .gitignore from packages).
  fs.writeFileSync(
    path.join(targetDir, ".gitignore"),
    ["node_modules", "dist", ".astro", ".turbo", ".env", ".dev.vars", ""].join(
      "\n",
    ),
  );

  console.log(`
✅  Garden created — ${cleanName}

    cd ${cleanName}
    pnpm install
    pnpm dev

Add a vertical slice any time with:  stnd module <name>
`);
}
