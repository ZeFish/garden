#!/usr/bin/env node
/**
 * journal.mjs
 * Simple daily journal helper for Standard Garden development.
 *
 * This version intentionally uses the repo-root `logs/` directory as the canonical location.
 * No per-app fallback is used to avoid confusion.
 */

import fs from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync, execSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Find repo root heuristically (look for `apps` + `packages` siblings)
function findRepoRoot(start = __dirname) {
  let dir = start;
  while (true) {
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    try {
      const appsExists = existsSync(path.join(parent, "apps"));
      const pkgsExists = existsSync(path.join(parent, "packages"));
      if (appsExists && pkgsExists) return parent;
    } catch (e) {
      // fall-through
    }
    dir = parent;
  }
}

const repoRoot = findRepoRoot();
if (!repoRoot) {
  console.warn("Could not detect repository root. Using current working directory for logs.");
}
const LOGS_DIR = repoRoot ? path.join(repoRoot, "logs") : path.resolve(process.cwd(), "logs");

function fmtYYMMDD(d = new Date()) {
  const yy = String(d.getFullYear()).slice(-2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}
function fmtISODate(d = new Date()) { return d.toISOString().slice(0,10); }

async function ensureLogsDir() { await fs.mkdir(LOGS_DIR, { recursive: true }); }
function filePathForYYMMDD(yyMMdd) { return path.join(LOGS_DIR, `${yyMMdd}.md`); }

function getGitInfo() {
  try {
    const sha = execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
    const status = execSync("git status --porcelain", { encoding: "utf8" })
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => l.replace(/^\s*[AMDR?]+\s+/, ""));
    return { commit: sha, files: status };
  } catch (e) {
    return { commit: null, files: [] };
  }
}

async function createIfMissing(fp, date) {
  if (!existsSync(fp)) {
    const header = `# Log: ${fmtISODate(date)}\n\n> Created: ${new Date().toISOString()} \n\n---\n\n`;
    await fs.writeFile(fp, header, { encoding: "utf8" });
  }
}

async function appendEntry(fp, title, body, meta = {}) {
  const time = new Date().toISOString().slice(11, 16);
  let entry = `### ${time} — ${title}\n\n`;
  entry += `${body}\n\n`;
  if (meta.files && meta.files.length) { entry += `- files: ${meta.files.join(", ")}\n`; }
  if (meta.commit) { entry += `- commit: ${meta.commit}\n`; }
  entry += `\n---\n\n`;
  await fs.appendFile(fp, entry, { encoding: "utf8" });
}

function openEditor(fp) {
  const editor = process.env.EDITOR || process.env.VISUAL || (process.platform === "win32" ? "notepad" : "vi");
  const res = spawnSync(editor, [fp], { stdio: "inherit" });
  return res.status === 0;
}

async function viewFile(fp) {
  try { const content = await fs.readFile(fp, { encoding: "utf8" }); console.log(content); }
  catch (e) { console.error("Error reading file:", e.message); process.exit(1); }
}

async function listLogs() { const items = await fs.readdir(LOGS_DIR); const md = items.filter((f) => f.endsWith('.md')).sort(); if (md.length === 0) { console.log('No logs yet.'); return; } md.forEach((f) => console.log(f)); }

async function main() {
  await ensureLogsDir();
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  if (!cmd || cmd === 'add') {
    const message = argv.slice(cmd === 'add' ? 1 : 0).join(' ').trim();
    if (!message) {
      if (!process.stdin.isTTY) {
        let stdin = '';
        for await (const chunk of process.stdin) stdin += chunk;
        const body = stdin.trim();
        if (!body) { console.error('No input provided. Use: journal.mjs "my note" or pipe content via stdin.'); process.exit(1); }
        const fp = filePathForYYMMDD(fmtYYMMDD()); await createIfMissing(fp, new Date()); const git = getGitInfo(); await appendEntry(fp, body.split('\n')[0].slice(0,80), body, git); console.log(`Appended to ${fp}`); return;
      }
      console.error('No message provided. Use: journal.mjs "my note" or pipe content via stdin.'); process.exit(1);
    }
    const fp = filePathForYYMMDD(fmtYYMMDD()); await createIfMissing(fp, new Date()); const git = getGitInfo(); await appendEntry(fp, message.slice(0,80), message, git); console.log(`✓ Appended to ${fp}`); return;
  }
  if (cmd === 'date') {
    const dateArg = argv[1]; const message = argv.slice(2).join(' ').trim();
    if (!dateArg || !/^(\d{6}|\d{8})$/.test(dateArg)) { console.error('Usage: journal.mjs date YYMMDD|YYYYMMDD "message"'); process.exit(1); }
    const yyMMdd = dateArg.length === 8 ? dateArg.slice(2) : dateArg; const fp = filePathForYYMMDD(yyMMdd); await createIfMissing(fp, new Date()); if (!message) { console.log(`Opening ${fp} in editor (no message provided)...`); openEditor(fp); return; } const git = getGitInfo(); await appendEntry(fp, message.slice(0,80), message, git); console.log(`✓ Appended to ${fp}`); return;
  }
  if (cmd === 'edit') { const fp = filePathForYYMMDD(fmtYYMMDD()); await createIfMissing(fp, new Date()); const ok = openEditor(fp); if (!ok) console.error('Editor exit with non-zero status'); return; }
  if (cmd === 'view') { const fp = filePathForYYMMDD(fmtYYMMDD()); if (!existsSync(fp)) { console.log('No entry for today yet.'); return; } await viewFile(fp); return; }
  if (cmd === 'list') { await listLogs(); return; }
  console.error('Unknown command. Supported: add | edit | view | date | list'); process.exit(1);
}

main().catch((e) => { console.error('Unexpected error:', e); process.exit(1); });