#!/usr/bin/env node
/**
 * journal.mjs — append a Standard project journal entry to today's daily note.
 *
 * File-over-app: the journal lives in the vault's daily notes
 * (Atelier/Logs/YYMMDD.md, the Obsidian daily-notes convention). Each entry is
 * appended as its own "## HH:MM #standard" time heading. The index note is
 * `Standard/Journal.md`.
 *
 * Usage (from repo root or any app via `pnpm journal`):
 *   node scripts/journal.mjs "Fixed the compost worker"
 *   echo "Multi-line entry" | node scripts/journal.mjs
 *   node scripts/journal.mjs view          # print today's daily note
 *
 * The previous incarnation of this script (logs/ folder in the repo) was
 * lost; this one replaces it now that the vault is symlinked into the repo
 * (vault/Atelier → ~/Documents/Atelier).
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const VAULT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "vault",
  "Atelier",
);
const LOGS = path.join(VAULT, "Logs");

const now = new Date();
const yy = String(now.getFullYear()).slice(2);
const mm = String(now.getMonth() + 1).padStart(2, "0");
const dd = String(now.getDate()).padStart(2, "0");
const dailyPath = path.join(LOGS, `${yy}${mm}${dd}.md`);

function todayTemplate() {
  const iso = `${now.getFullYear()}-${mm}-${dd}`;
  const human = now.toLocaleDateString("fr-CA", {
    day: "numeric",
    month: "long",
  });
  return `---
title:
aliases:
created: ${iso}
modified: ${iso}
tags: [log]
type: note
publish: false
visibility: private
---
# ${human}

`;
}

const args = process.argv.slice(2);

if (args[0] === "view") {
  if (existsSync(dailyPath)) {
    console.log(readFileSync(dailyPath, "utf8"));
  } else {
    console.log(`(pas de daily note aujourd'hui : ${dailyPath})`);
  }
  process.exit(0);
}

let entry = args.join(" ").trim();
if (!entry && !process.stdin.isTTY) {
  entry = readFileSync(0, "utf8").trim();
}
if (!entry) {
  console.error('Usage: pnpm journal "ce qui a été fait"  (ou pipe stdin)');
  process.exit(1);
}

let content = existsSync(dailyPath)
  ? readFileSync(dailyPath, "utf8")
  : todayTemplate();

const hh = String(now.getHours()).padStart(2, "0");
const min = String(now.getMinutes()).padStart(2, "0");
const time = `${hh}:${min}`;

// Each entry is its own time-stamped heading, appended in chronological order.
const block = `## ${time} #standard\n\n${entry}\n`;
content = content.trimEnd() + `\n\n${block}`;

writeFileSync(dailyPath, content);
console.log(`✓ Journal → Logs/${yy}${mm}${dd}.md`);
