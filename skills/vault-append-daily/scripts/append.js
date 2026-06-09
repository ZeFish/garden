#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function findVaultPath() {
  const possiblePaths = [
    path.resolve(process.cwd(), "apps/portfolio/vault"),
    path.resolve(process.cwd(), "vault"),
    // Check if Atelier vault is configured via GEMINI.md or just assume apps/portfolio/vault
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  // Try to find the symlink destination if needed
  try {
    const symlink = path.resolve(process.cwd(), "apps/portfolio/vault");
    if (fs.lstatSync(symlink).isSymbolicLink()) {
       return fs.realpathSync(symlink);
    }
  } catch (e) {}

  return null;
}

function fmtYYMMDD(d = new Date()) {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

function fmtTime(d = new Date()) {
  return d.toISOString().slice(11, 16);
}

function fmtISODate(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

const vaultPath = findVaultPath();
if (!vaultPath) {
  console.error("Vault not found. Please ensure 'apps/portfolio/vault' exists.");
  process.exit(1);
}

const logsDir = path.join(vaultPath, "Logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const yyMMdd = fmtYYMMDD();
const filePath = path.join(logsDir, `${yyMMdd}.md`);

const message = process.argv.slice(2).join(' ').trim();

if (!message) {
  console.error("Please provide a message to append.");
  process.exit(1);
}

if (!fs.existsSync(filePath)) {
  const header = `---
created: ${new Date().toISOString()}
modified: ${new Date().toISOString()}
---
# Log: ${fmtISODate()}

`;
  fs.writeFileSync(filePath, header, { encoding: 'utf8' });
}

let entry = `### ${fmtTime()} — ${message.split('\\n')[0].slice(0, 50)}...\n\n`;
entry += `${message}\n\n`;

// Optionally add git info if we are in a git repo
try {
  const sha = execSync("git rev-parse --short HEAD", { stdio: 'pipe', encoding: "utf8" }).trim();
  const status = execSync("git status --porcelain", { stdio: 'pipe', encoding: "utf8" })
    .trim()
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => l.replace(/^\s*[AMDR?]+\s+/, ""));

  if (status.length > 0 || sha) {
    if (status.length) { entry += `- files: ${status.join(", ")}\n`; }
    if (sha) { entry += `- commit: ${sha}\n`; }
  }
} catch (e) {
  // Not in a git repo, ignore
}

entry += `\n---\n\n`;

fs.appendFileSync(filePath, entry, { encoding: 'utf8' });

console.log(`Success: Appended note to ${yyMMdd}.md in Logs folder.`);
