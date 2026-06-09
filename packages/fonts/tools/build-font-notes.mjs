#!/usr/bin/env node
/**
 * build-font-notes.mjs — Generate Obsidian-compatible .md notes for each font.
 *
 * These notes embed the font files as base64 data URIs within a CSS block,
 * allowing the fonts to be used directly in Obsidian via the Chisel plugin
 * or other CSS-in-JS/CSS-in-Markdown tools.
 *
 * Usage: node packages/fonts/tools/build-font-notes.mjs
 */

import { readFileSync, writeFileSync, existsSync, readdirSync, lstatSync } from "node:fs";
import { join, dirname, basename, extname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = join(__dirname, "..");

/**
 * Heuristic to determine font-weight and font-style from filename
 */
function parseFontFilename(filename) {
  const name = filename.toLowerCase();
  let weight = "400";
  let style = "normal";

  if (name.includes("thin")) weight = "100";
  else if (name.includes("extralight")) weight = "200";
  else if (name.includes("light")) weight = "300";
  else if (name.includes("semibold")) weight = "600";
  else if (name.includes("bold")) weight = "700";
  else if (name.includes("extrabold")) weight = "800";
  else if (name.includes("black")) weight = "900";
  else if (name.includes("medium")) weight = "500";

  if (name.includes("italic")) style = "italic";

  // Handle Variable Fonts
  if (name.includes("variable") || name.includes("var")) {
    weight = "100 900";
  }

  return { weight, style };
}

async function generateFontNote(fontDir) {
  const dirPath = join(FONTS_DIR, fontDir);
  const indexPath = join(dirPath, "index.module.js");

  if (!existsSync(indexPath)) return false;

  // Dynamically import the module to get metadata
  // Since it's an ESM module in the workspace, we can try to read it or import it.
  // Reading it with a regex is safer than import() if we don't want to deal with
  // experimental flags or paths in this context.
  const indexContent = readFileSync(indexPath, "utf-8");
  const labelMatch = indexContent.match(/label:\s*["'](.+?)["']/);
  const descMatch = indexContent.match(/description:\s*["'](.+?)["']/);

  const label = labelMatch ? labelMatch[1] : fontDir;
  const description = descMatch ? descMatch[1] : "";
  const fontFamily = label.split("(")[0].trim();

  const fontsSubDir = join(dirPath, "fonts");
  if (!existsSync(fontsSubDir)) {
    console.warn(`· ${fontDir}: No fonts/ subdirectory found, skipping note generation.`);
    return false;
  }

  const fontFiles = readdirSync(fontsSubDir).filter(f =>
    [".woff2", ".ttf", ".woff"].includes(extname(f).toLowerCase())
  );

  if (fontFiles.length === 0) return false;

  let cssBlocks = "";
  for (const fontFile of fontFiles) {
    const filePath = join(fontsSubDir, fontFile);
    const data = readFileSync(filePath);
    const base64 = data.toString("base64");
    const ext = extname(fontFile).toLowerCase().slice(1);
    const mimeType = ext === "ttf" ? "font/ttf" : `font/${ext}`;

    const { weight, style } = parseFontFilename(fontFile);

    cssBlocks += `@font-face {
    font-family: "${fontFamily}";
    src: url("data:${mimeType};base64,${base64}");
    font-weight: ${weight};
    font-style: ${style};
    font-display: swap;
}\n\n`;
  }

  const now = new Date().toISOString().replace(/T/, " ").replace(/\..+/, "").slice(0, 16);

  const mdContent = `---
aliases: []
created: ${now}
modified: ${now}
cssclasses: []
maturity:
publish: false
stnd: true
tags:
  - design
type: font
visibility: private
---

# ${label}

${description}

\`\`\`css
${cssBlocks}\`\`\`
`;

  const mdFileName = fontFamily + ".md";
  writeFileSync(join(dirPath, mdFileName), mdContent);
  return true;
}

const fontDirs = readdirSync(FONTS_DIR).filter(d =>
  lstatSync(join(FONTS_DIR, d)).isDirectory() && d !== "node_modules" && d !== "tools"
);

console.log(`Generating font notes for ${fontDirs.length} packages...\n`);

let n = 0;
for (const dir of fontDirs) {
  try {
    if (await generateFontNote(dir)) {
      n++;
      console.log(`✓ ${dir}`);
    }
  } catch (err) {
    console.error(`✗ ${dir}: ${err.message}`);
  }
}

console.log(`\nSuccessfully generated ${n} font note(s).`);
