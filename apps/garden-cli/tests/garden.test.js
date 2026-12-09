import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { updateFrontmatter } from "../src/core/index.js";

const cliRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("garden CLI binary works end-to-end for help and single-file compilation", () => {
  const gardenBin = path.join(cliRoot, "bin", "garden.js");
  const helpOut = execFileSync(process.execPath, [gardenBin, "help"], {
    encoding: "utf8",
  });
  assert.match(helpOut, /Standard Garden CLI/);
  assert.match(helpOut, /garden push/);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "garden-cli-test-"));
  const mdPath = path.join(tmpDir, "seed.md");
  const outPath = path.join(tmpDir, "seed.html");
  fs.writeFileSync(mdPath, "---\ntitle: Seed\n---\n\n# Seed\n\nOffline garden.\n");

  execFileSync(process.execPath, [gardenBin, mdPath, "-o", outPath], {
    encoding: "utf8",
  });
  assert.ok(fs.existsSync(outPath));
  assert.match(fs.readFileSync(outPath, "utf8"), /Offline garden\./);
});

test("updateFrontmatter updates and removes garden metadata without touching body", () => {
  const initial = "---\ntitle: Hello\npublish: true\n---\n\n# Hello\nBody text.\n";
  const pushed = updateFrontmatter(initial, {
    "garden-url": "https://standard.garden/@francis/hello",
    "garden-short": "https://stnd.gd/abc123",
    permalink: "hello",
  });
  assert.match(pushed, /garden-url: https:\/\/standard\.garden\/@francis\/hello/);
  assert.match(pushed, /garden-short: https:\/\/stnd\.gd\/abc123/);
  assert.match(pushed, /permalink: hello/);
  assert.match(pushed, /# Hello\nBody text\./);

  const cleaned = updateFrontmatter(pushed, {}, ["garden-url", "garden-short"]);
  assert.doesNotMatch(cleaned, /garden-url:/);
  assert.doesNotMatch(cleaned, /garden-short:/);
  assert.match(cleaned, /permalink: hello/);
  assert.match(cleaned, /# Hello\nBody text\./);
});

