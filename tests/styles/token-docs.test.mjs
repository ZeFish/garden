/**
 * A token's documentation must not quote a value the code contradicts.
 *
 * The token reference (stnd.build/manual/css/token) is generated from the
 * stylesheet: the value column is read from the declaration, the description
 * from the `@property` comment above it. A description that also spells the
 * value out in backticks, `(\`clamp(1rem, 3vw, 2.5rem)\`)`, is a second copy,
 * and the second copy is the one that goes stale. This test fails when one
 * disagrees; better still, leave the value out and let the column show it.
 *
 *     node --test tests/styles/token-docs.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { declaredValues } from "../../packages/styles/token-docs.js";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../packages/styles");
const files = readdirSync(dir).filter((f) => /^_standard-\d+.*\.scss$/.test(f) && !f.includes("-99-debug"));

const squash = (v) => v.replace(/`/g, "").replace(/\s+/g, "");
const VALUE_LIKE = /^(calc|clamp|var|min|max|\d|-\d|oklch|oklab|rgb|light-dark)/;

const declared = new Map();
const documented = [];
for (const file of files) {
  const raw = readFileSync(path.join(dir, file), "utf8");
  for (const m of raw.matchAll(/@property\s+(?:\{[^}]*\}\s+)?(--[a-z0-9-]+)[ \t]+(.+)/g)) documented.push({ file, name: m[1], text: m[2] });
  for (const [name, value] of declaredValues(raw)) if (!declared.has(name)) declared.set(name, value);
}

test("no @property description quotes a value that disagrees with the code", () => {
  const stale = [];
  for (const { file, name, text } of documented) {
    const quoted = text.match(/\s*\((`[^`]+`)\)\.?\s*$/);
    if (!quoted || !declared.has(name)) continue;
    const value = quoted[1].slice(1, -1);
    if (VALUE_LIKE.test(value) && squash(value) !== squash(declared.get(name))) {
      stale.push(`${name} (${file}): the comment says ${value}, the code says ${declared.get(name)}`);
    }
  }
  assert.deepEqual(stale, [], `Stale values in @property comments:\n  ${stale.join("\n  ")}`);
});

test("every token has a description", { todo: "report only: see the count below" }, () => {
  const described = new Set(documented.map((d) => d.name));
  const bare = [...declared.keys()].filter((t) => !described.has(t) && !/^--color-(light|dark)-/.test(t));
  console.log(`${bare.length} of ${declared.size} declared tokens have no @property description`);
});
