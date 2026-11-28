import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { runPress } from "../src/commands/press.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(__dirname, "..");
const tmpDirs = [];

function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stnd-press-test-"));
  tmpDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tmpDirs) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("stnd press compiles a single Markdown file into standalone offline HTML", async () => {
  const dir = makeTempDir();
  const mdPath = path.join(dir, "essay.md");
  const outPath = path.join(dir, "essay.html");

  fs.writeFileSync(
    mdPath,
    `---
title: Quiet Craft
theme: editorial
reading-width: 40rem
---

# Quiet Craft

## First Section

Some calm prose.

## Second Section

More prose.
`,
    "utf8",
  );

  await runPress([mdPath, "-o", outPath]);
  assert.ok(fs.existsSync(outPath));
  const html = fs.readFileSync(outPath, "utf8");
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /<title>Quiet Craft<\/title>/);
  assert.match(html, /data-theme="editorial"/);
  assert.match(html, /--reading-width: 40rem;/);
  assert.match(html, /--color-light-accent: #1f4f82;/);
  assert.match(html, /data-stnd="styles"/);
  assert.match(html, /On this page \(2\)/);
  assert.match(html, /<p>Some calm prose\.<\/p>/);
});

test("stnd press compiles a nested directory into a linked offline site with assets", async () => {
  const srcDir = makeTempDir();
  const outDir = path.join(makeTempDir(), "site");

  fs.mkdirSync(path.join(srcDir, "start"), { recursive: true });
  fs.mkdirSync(path.join(srcDir, "reference"), { recursive: true });

  fs.writeFileSync(
    path.join(srcDir, "start", "intro.md"),
    `---\ntitle: Intro\norder: 1\n---\n\n# Intro\n\nSee [Setup](/start/setup).\n`,
  );
  fs.writeFileSync(
    path.join(srcDir, "start", "setup.md"),
    `---\ntitle: Setup\norder: 2\npublish: true\n---\n\n# Setup\n\nReady.\n`,
  );
  fs.writeFileSync(
    path.join(srcDir, "start", "secret.md"),
    `---\ntitle: Secret\npublish: false\n---\n\nHidden.\n`,
  );
  fs.writeFileSync(
    path.join(srcDir, "reference", "api.md"),
    `---\ntitle: API\n---\n\n# API\n\nEndpoint docs.\n`,
  );
  fs.writeFileSync(path.join(srcDir, "start", "diagram.svg"), "<svg></svg>");

  await runPress([srcDir, "-o", outDir, "--title", "My Manual", "--theme", "documentation"]);

  assert.ok(fs.existsSync(path.join(outDir, "index.html")));
  assert.ok(fs.existsSync(path.join(outDir, "assets", "standard.css")));
  assert.ok(fs.existsSync(path.join(outDir, "assets", "manual.css")));
  assert.ok(fs.existsSync(path.join(outDir, "search-index.json")));
  assert.ok(fs.existsSync(path.join(outDir, "start", "intro.html")));
  assert.ok(fs.existsSync(path.join(outDir, "start", "setup.html")));
  assert.ok(fs.existsSync(path.join(outDir, "reference", "api.html")));
  assert.ok(fs.existsSync(path.join(outDir, "start", "diagram.svg")));
  assert.equal(fs.existsSync(path.join(outDir, "start", "secret.html")), false);

  const introHtml = fs.readFileSync(path.join(outDir, "start", "intro.html"), "utf8");
  assert.match(introHtml, /href="\.\.\/assets\/standard\.css"/);
  assert.match(introHtml, /href="setup\.html"/);

  // --strict skips pages without `publish: true`
  const strictOut = path.join(makeTempDir(), "strict-site");
  await runPress([srcDir, "-o", strictOut, "--strict"]);
  assert.equal(fs.existsSync(path.join(strictOut, "start", "intro.html")), false);
  assert.ok(fs.existsSync(path.join(strictOut, "start", "setup.html")));
});

test("garden CLI binary works end-to-end for help and single-file compilation", () => {
  const gardenBin = path.join(cliRoot, "bin", "garden.js");
  const helpOut = execFileSync(process.execPath, [gardenBin, "help"], {
    encoding: "utf8",
  });
  assert.match(helpOut, /Standard Garden CLI/);

  const dir = makeTempDir();
  const mdPath = path.join(dir, "seed.md");
  const outPath = path.join(dir, "seed.html");
  fs.writeFileSync(mdPath, "---\ntitle: Seed\n---\n\n# Seed\n\nOffline garden.\n");

  execFileSync(process.execPath, [gardenBin, mdPath, "-o", outPath], {
    encoding: "utf8",
  });
  assert.ok(fs.existsSync(outPath));
  assert.match(fs.readFileSync(outPath, "utf8"), /Offline garden\./);
});
