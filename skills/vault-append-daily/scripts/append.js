#!/usr/bin/env node
// Append an entry to today's daily note, conforming to the Standard
// daily-note format (Kernel/Manual/Standard-Daily-Note.md; canonical impl
// scripts/journal.mjs):
//   - vault: Atelier/Logs/YYMMDD.md (created from the [log] template if missing)
//   - each entry: "## HH:MM #tag" (LOCAL time) + body, appended chronologically
//
// Usage: node append.js [--tag <tag>] "message"
//   --tag  a short, contextual tag for the entry (no leading #); default "log".

const fs = require("fs");
const path = require("path");
const os = require("os");

function findVaultPath() {
  const candidates = [
    path.resolve(process.cwd(), "apps/portfolio/vault"), // repo symlink → Atelier
    path.resolve(process.cwd(), "vault/Atelier"),
    path.join(os.homedir(), "Documents", "Atelier"),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return fs.realpathSync(p);
    } catch {}
  }
  return null;
}

const pad = (n) => String(n).padStart(2, "0");

// --- args -------------------------------------------------------------------
const argv = process.argv.slice(2);
let tag = "log";
const rest = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--tag") tag = (argv[++i] || "log").replace(/^#/, "").trim() || "log";
  else rest.push(argv[i]);
}
const message = rest.join(" ").trim();
if (!message) {
  console.error('Usage: append.js [--tag <tag>] "message"');
  process.exit(1);
}

// --- vault + paths ----------------------------------------------------------
const vault = findVaultPath();
if (!vault) {
  console.error("Vault not found (looked for apps/portfolio/vault, vault, ~/Documents/Atelier).");
  process.exit(1);
}
const logs = path.join(vault, "Logs");
fs.mkdirSync(logs, { recursive: true });

const now = new Date();
const yy = String(now.getFullYear()).slice(-2);
const mm = pad(now.getMonth() + 1);
const dd = pad(now.getDate());
const file = path.join(logs, `${yy}${mm}${dd}.md`);

// New daily note: same template as scripts/journal.mjs.
function template() {
  const iso = `${now.getFullYear()}-${mm}-${dd}`;
  const human = now.toLocaleDateString("fr-CA", { day: "numeric", month: "long" });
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

// --- append -----------------------------------------------------------------
let content = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : template();
const time = `${pad(now.getHours())}:${pad(now.getMinutes())}`; // LOCAL time
const block = `## ${time} #${tag}\n\n${message}\n`;
content = content.replace(/\s+$/, "") + `\n\n${block}`;
fs.writeFileSync(file, content, "utf8");

console.log(`✓ → Logs/${yy}${mm}${dd}.md  (## ${time} #${tag})`);
