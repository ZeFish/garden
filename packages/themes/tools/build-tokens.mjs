#!/usr/bin/env node
// build-tokens.mjs — generate downstream artifacts from each theme's canonical
// tokens.yaml (the SINGLE SOURCE OF TRUTH for design-token VALUES).
//
// Today this emits the web partial `_tokens.generated.scss`. The same canonical
// file is the future source for emulsion (themes.yml), zed (Forest-Theme), and
// the Obsidian vault note — each a separate target added here later.
//
//   node packages/themes/tools/build-tokens.mjs            # all themes with a tokens.yaml
//   node packages/themes/tools/build-tokens.mjs mono swiss # specific themes
//
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const THEMES_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");

// Emit the `:root[data-theme="x"] { --token: value; ... }` block the web bundles.
function generateWebScss(theme) {
  const dir = join(THEMES_DIR, theme);
  const tokensPath = join(dir, "tokens.yaml");
  if (!existsSync(tokensPath)) return false;

  const doc = parse(readFileSync(tokensPath, "utf8"));
  const selector =
    doc.meta?.selector ||
    `:root[data-theme="${theme}"],\n[data-theme="${theme}"]`;
  const tokens = doc.tokens || {};

  const decls = Object.entries(tokens).map(([k, v]) => `  --${k}: ${v};`);
  const out = [
    "/* AUTO-GENERATED from tokens.yaml — do not edit by hand. */",
    "/* Regenerate: node packages/themes/tools/build-tokens.mjs */",
    `${selector} {`,
    ...decls,
    "}",
    "",
  ].join("\n");

  writeFileSync(join(dir, "_tokens.generated.scss"), out);
  return true;
}

const args = process.argv.slice(2);
const themes = args.length
  ? args
  : readdirSync(THEMES_DIR).filter((d) =>
      existsSync(join(THEMES_DIR, d, "tokens.yaml")),
    );

let n = 0;
for (const t of themes) {
  if (generateWebScss(t)) {
    n++;
    console.log(`✓ ${t}/_tokens.generated.scss`);
  } else {
    console.warn(`· ${t}: no tokens.yaml, skipped`);
  }
}
console.log(`\n${n} theme(s) generated.`);
