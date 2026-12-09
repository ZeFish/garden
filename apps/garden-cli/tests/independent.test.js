import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The CLI must not know Obsidian exists. This keeps it that way.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? files(p) : [p];
  });
}

test("no source file of the CLI mentions Obsidian or a vault", () => {
  const sources = [...files(path.join(root, "src")), path.join(root, "bin", "garden.js")];
  const hits = sources.filter((f) => /obsidian|vault|data\.json|ledger/i.test(fs.readFileSync(f, "utf8")));
  assert.deepEqual(hits.map((f) => path.relative(root, f)), []);
});

test("the CLI's package does not advertise Obsidian either", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
  assert.doesNotMatch(JSON.stringify(pkg.keywords || []), /obsidian/i);
});
