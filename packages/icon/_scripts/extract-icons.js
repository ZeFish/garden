#!/usr/bin/env node
/**
 * extract-icons.js
 *
 * One-time migration script: extracts individual SVG files from the installed
 * @iconify-json/* packages and writes them to packages/icon/icons/{prefix}/{name}.svg
 *
 * Usage:
 *   node packages/icon/scripts/extract-icons.js
 *
 * After running this script you can remove the @iconify-json/* dependencies
 * from packages/icon/package.json.
 */

import { fileURLToPath } from "url";
import * as path from "path";
import * as fs from "fs/promises";
import { getIconData, iconToSVG, iconToHTML, replaceIDs } from "@iconify/utils";
import { createRequire } from "module";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const iconDir = path.resolve(__dirname, "../icons");
const require = createRequire(import.meta.url);

// ── 1. Collect all icon identifiers used across the monorepo ────────────────

// Start with all tokens defined in tokens.js
const { tokens } = await import("../tokens.js");
const tokenIcons = Object.values(tokens);

// Scan monorepo source files for additional icon="prefix:name" usages
const monoRoot = path.resolve(__dirname, "../../../");
const scannedIcons = await scanMonorepo(monoRoot);

const allIcons = [...new Set([...tokenIcons, ...scannedIcons])].filter(
  (id) => id && id.includes(":")
);

console.log(`Found ${allIcons.length} unique icon identifiers to extract.\n`);

// ── 2. Grouped by prefix ─────────────────────────────────────────────────────

const byPrefix = {};
for (const iconId of allIcons) {
  const colonIdx = iconId.indexOf(":");
  const prefix = iconId.substring(0, colonIdx);
  const name = iconId.substring(colonIdx + 1);
  if (!byPrefix[prefix]) byPrefix[prefix] = [];
  byPrefix[prefix].push(name);
}

// ── 3. Load icon sets and write SVG files ────────────────────────────────────

let written = 0;
let skipped = 0;
let errors = 0;

for (const [prefix, names] of Object.entries(byPrefix)) {
  const iconSet = await loadIconSet(prefix);
  if (!iconSet) {
    console.warn(`  ⚠  Could not load icon set: ${prefix} — skipping ${names.length} icon(s)`);
    skipped += names.length;
    continue;
  }

  const outDir = path.join(iconDir, prefix);
  await fs.mkdir(outDir, { recursive: true });

  for (const name of names) {
    const data = getIconData(iconSet, name);
    if (!data) {
      console.warn(`  ⚠  Icon not found: ${prefix}:${name}`);
      errors++;
      continue;
    }

    const svg = buildSvg(data);
    const outFile = path.join(outDir, `${name}.svg`);
    await fs.writeFile(outFile, svg, "utf8");
    written++;
  }

  console.log(`  ✓  ${prefix}: ${names.length} icon(s) written`);
}

console.log(`\nDone. Written: ${written}  Skipped: ${skipped}  Errors: ${errors}`);
console.log(`\nIcon files are in: packages/icon/icons/`);
console.log(`\nNext step: remove @iconify-json/* from packages/icon/package.json`);

// ── Helpers ──────────────────────────────────────────────────────────────────

async function loadIconSet(prefix) {
  const packageName = `@iconify-json/${prefix}`;
  try {
    const jsonPath = require.resolve(`${packageName}/icons.json`);
    const raw = await fs.readFile(jsonPath, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function buildSvg(data) {
  const rendered = iconToSVG(data, {});
  const attributes = {
    ...rendered.attributes,
    role: "img",
    "aria-hidden": "true",
  };
  return iconToHTML(replaceIDs(rendered.body), attributes);
}

async function scanMonorepo(root) {
  const results = [];
  const extensions = [".astro", ".svelte", ".ts", ".js", ".tsx", ".jsx"];
  const excludeDirs = new Set(["node_modules", ".git", "dist", ".turbo", "build"]);

  async function walk(dir) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!excludeDirs.has(entry.name)) {
          await walk(path.join(dir, entry.name));
        }
      } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
        const filePath = path.join(dir, entry.name);
        try {
          const content = await fs.readFile(filePath, "utf8");
          // Match icon="prefix:name" and icon={'prefix:name'} and icon={`prefix:name`}
          const matches = content.matchAll(/icon=["'`]([a-z0-9-]+:[a-z0-9-]+)["'`]/g);
          for (const match of matches) {
            results.push(match[1]);
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  await walk(root);
  return results;
}
