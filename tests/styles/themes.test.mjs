/**
 * Themes stay in step with the framework.
 *
 * A theme is `tokens.yaml` (the values) plus a few hand-written rules. Two things rot
 * silently when `@stnd/styles` changes:
 *
 * 1. A theme reads a token that no longer exists (`var(--radius-s)` after the rename to
 *    `--radius-sm`). The declaration becomes invalid at computed-value time and the
 *    property quietly falls back to its initial value: the corner is square, the
 *    colour is gone, and nothing reports it.
 * 2. A theme sets a token to the value the framework already gives it. Harmless today,
 *    but it pins the theme against the next change of that default, and it hides which
 *    tokens a theme really changes.
 *
 *     node --test tests/styles/themes.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { declaredValues } from "../../packages/styles/token-docs.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const stylesDir = path.join(root, "packages/styles");
const themesDir = path.join(root, "packages/themes");

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// What the framework declares, first declaration wins.
const defaults = new Map();
for (const f of readdirSync(stylesDir).filter((f) => /^_standard-\d+.*\.scss$/.test(f)).sort()) {
  for (const [name, value] of declaredValues(readFileSync(path.join(stylesDir, f), "utf8"))) {
    if (!defaults.has(name)) defaults.set(name, value);
  }
}

const themes = readdirSync(themesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && !d.name.startsWith("_") && !["node_modules", "dist"].includes(d.name))
  .map((d) => d.name);

/** `tokens.yaml` → `{ key: value }` (flat `tokens:` map, which is all the files use). */
function yamlTokens(theme) {
  let text;
  try {
    text = readFileSync(path.join(themesDir, theme, "tokens.yaml"), "utf8");
  } catch {
    return {};
  }
  const out = {};
  let inside = false;
  for (const line of text.split("\n")) {
    if (line.startsWith("tokens:")) inside = true;
    else if (inside && /^\S/.test(line)) break;
    else if (inside) {
      const m = line.match(/^ {2}([a-z0-9-]+):\s*(.*)$/);
      if (m) out[m[1]] = m[2].trim().replace(/^"(.*)"$/, "$1").replace(/\\"/g, '"');
    }
  }
  return out;
}

const squash = (v) => v.replace(/\s+/g, "").replace(/^["']|["']$/g, "").toLowerCase();

// Obsidian's own variables, which a theme reads when it runs inside Obsidian.
const EXTERNAL = [/^--color-base-\d+$/, /^--(text|background|interactive|icon)-[a-z-]+$/];
// Names the loops generate (`--space-4`, `--scale-d2`).
const GENERATED = /^--(space|scale)-d?\d+$/;

test("no theme sets a token to the value the framework already gives it", () => {
  const same = [];
  for (const theme of themes) {
    for (const [key, value] of Object.entries(yamlTokens(theme))) {
      const framework = defaults.get(`--${key}`);
      if (framework !== undefined && squash(framework) === squash(value)) same.push(`${theme}: ${key}: ${value}`);
    }
  }
  assert.deepEqual(same, [], `Same as the framework default, remove from tokens.yaml:\n  ${same.join("\n  ")}`);
});

test("themes read only tokens that exist", () => {
  const declared = new Set(defaults.keys());
  for (const theme of themes) for (const key of Object.keys(yamlTokens(theme))) declared.add(`--${key}`);
  const missing = [];
  for (const theme of themes) {
    const dir = path.join(themesDir, theme);
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".scss"))) {
      for (const name of declaredValues(readFileSync(path.join(dir, f), "utf8")).keys()) declared.add(name);
    }
  }
  for (const theme of themes) {
    const dir = path.join(themesDir, theme);
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".scss"))) {
      for (const m of strip(readFileSync(path.join(dir, f), "utf8")).matchAll(/var\(\s*(--[a-z0-9-]+)/g)) {
        const name = m[1];
        if (declared.has(name) || GENERATED.test(name) || EXTERNAL.some((re) => re.test(name))) continue;
        missing.push(`${theme}/${f}: ${name}`);
      }
    }
  }
  assert.deepEqual([...new Set(missing)], [], `Read but never declared (renamed or removed?):\n  ${[...new Set(missing)].join("\n  ")}`);
});

test("every documented theme-authoring hook is read by the framework", () => {
  // "Theme Authoring Hooks" lists the custom properties a theme or a note's frontmatter
  // may set. One that nothing reads is a promise the framework does not keep: a theme sets
  // it, the guide documents it, and the page does not change.
  const tokens = readFileSync(path.join(stylesDir, "_standard-01-token.scss"), "utf8");
  const block = tokens.slice(tokens.indexOf("@name Theme Authoring Hooks"));
  const hooks = [...block.slice(0, block.indexOf("*/")).matchAll(/@property\s+(?:\{[^}]*\}\s+)?(--[a-z0-9-]+)/g)].map((m) => m[1]);
  assert.ok(hooks.length >= 4, `Expected the hook list, found ${hooks.length}`);
  const read = new Set();
  for (const f of readdirSync(stylesDir).filter((f) => /^_standard-\d+.*\.scss$/.test(f))) {
    for (const m of strip(readFileSync(path.join(stylesDir, f), "utf8")).matchAll(/var\(\s*(--[a-z0-9-]+)/g)) read.add(m[1]);
  }
  const unread = hooks.filter((h) => !read.has(h));
  assert.deepEqual(unread, [], `Documented as a theme hook but never read by @stnd/styles:\n  ${unread.join("\n  ")}`);
});
