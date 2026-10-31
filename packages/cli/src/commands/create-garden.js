import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import enquirer from "enquirer";
const { prompt } = enquirer;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// src/commands/create-garden.js -> ../../templates
const TEMPLATES_ROOT = path.resolve(__dirname, "../../templates");

const TEMPLATES = {
  garden: {
    dir: "garden",
    label: "Standard Garden",
    desc: "Digital garden with static markdown pages",
  },
  landing: {
    dir: "landing",
    label: "Landing Page",
    desc: "Showcase landing with Swiss grid, hero, and typography specimen",
  },
  blog: {
    dir: "blog",
    label: "Personal Blog",
    desc: "Chronological articles with reading time, tags, and book typography",
  },
  photo: {
    dir: "photo",
    label: "Photo Story",
    desc: "Visual essays, responsive masonry galleries, and EXIF metadata",
  },
};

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
  let templateChoice = null;
  let projectName = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "-t" || arg === "--template") {
      templateChoice = args[i + 1];
      i++;
    } else if (arg.startsWith("--template=")) {
      templateChoice = arg.split("=")[1];
    } else if (!projectName && !arg.startsWith("-")) {
      projectName = arg;
    }
  }

  if (templateChoice) {
    const key = templateChoice.toLowerCase();
    if (!TEMPLATES[key]) {
      console.error(
        `❌ Unknown template "${templateChoice}". Available templates: ${Object.keys(TEMPLATES).join(", ")}`,
      );
      process.exit(1);
    }
    templateChoice = key;
  } else if (process.stdout.isTTY) {
    try {
      const res = await prompt({
        type: "select",
        name: "template",
        message: "Choose a project template:",
        choices: [
          {
            name: "garden",
            message: "Standard Garden  (Digital garden with markdown pages)",
          },
          {
            name: "landing",
            message: "Landing Page     (Showcase landing with Swiss grid & hero)",
          },
          {
            name: "blog",
            message: "Personal Blog    (Articles, reading time & book typography)",
          },
          {
            name: "photo",
            message: "Photo Story      (Visual essays, masonry gallery & EXIF)",
          },
        ],
      });
      templateChoice = res.template;
    } catch {
      process.exit(0);
    }
  } else {
    templateChoice = "garden";
  }

  if (!projectName) {
    const defaultName =
      templateChoice === "blog"
        ? "my-blog"
        : templateChoice === "landing"
          ? "my-landing"
          : templateChoice === "photo"
            ? "my-photo-story"
            : "my-garden";
    try {
      const response = await prompt({
        type: "input",
        name: "name",
        message: `Name of your new ${TEMPLATES[templateChoice].label.toLowerCase()}?`,
        initial: defaultName,
      });
      projectName = response.name;
    } catch {
      process.exit(0);
    }
  }

  const targetDir = path.resolve(process.cwd(), projectName);
  const baseName = path.basename(targetDir);
  // Directory-safe name for package.json and title replacement
  const cleanName = baseName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  if (!cleanName) {
    console.error(`❌ "${projectName}" is not a usable project name.`);
    process.exit(1);
  }

  if (fs.existsSync(targetDir)) {
    console.error(`❌ Directory "${targetDir}" already exists.`);
    process.exit(1);
  }

  const templateDir = path.resolve(TEMPLATES_ROOT, TEMPLATES[templateChoice].dir);
  console.log(
    `🌱 Creating ${TEMPLATES[templateChoice].label} in: ${cleanName} ...`,
  );

  // 1. Copy template, hydrating placeholders.
  const hydrate = (text) => text.replace(/\{\{PROJECT_NAME\}\}/g, cleanName);
  copyRecursive(templateDir, targetDir, hydrate);

  // 2. Write .gitignore (npm strips committed .gitignore from packages).
  fs.writeFileSync(
    path.join(targetDir, ".gitignore"),
    ["node_modules", "dist", ".astro", ".turbo", ".env", ".dev.vars", ""].join(
      "\n",
    ),
  );

  console.log(`
✅  ${TEMPLATES[templateChoice].label} created — ${cleanName}

    cd ${cleanName}
    pnpm install
    pnpm dev

Add a vertical slice any time with:  stnd module <name>
`);
}
