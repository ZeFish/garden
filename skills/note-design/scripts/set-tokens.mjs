#!/usr/bin/env node
// set-tokens.mjs — safely merge stnd-obsidian design tokens into a note's
// EXISTING frontmatter. Replaces a key if present, inserts it otherwise; never
// duplicates a key or adds a second frontmatter block. Makes a .bak first.
//
// Usage:
//   node set-tokens.mjs <note.md> key=value [key=value ...]
//   node set-tokens.mjs <note.md> cssclasses+=full-width   # append to a list key
//
// Examples:
//   node set-tokens.mjs note.md theme=book optical-ratio=1.25 'font-header=EB Garamond' accent=#b45309
//   node set-tokens.mjs note.md cssclasses+=manifeste
//
// Numbers and true/false are written bare; simple identifiers ([A-Za-z0-9_-]) bare;
// everything else (spaces, #hex, commas, units) is double-quoted.

import fs from "node:fs";

const [, , notePath, ...pairs] = process.argv;
if (!notePath || pairs.length === 0) {
  console.error("usage: set-tokens.mjs <note.md> key=value [key+=value ...]");
  process.exit(1);
}

const LIST_KEYS = new Set(["cssclasses", "tags", "aliases", "styles", "scripts"]);

function quote(v) {
  if (/^-?\d+(\.\d+)?$/.test(v)) return v;          // number
  if (v === "true" || v === "false") return v;       // bool
  if (/^[A-Za-z0-9_-]+$/.test(v)) return v;          // simple identifier (theme: book)
  return `"${v.replace(/"/g, '\\"')}"`;              // anything else -> quoted
}

let text = fs.readFileSync(notePath, "utf8");

// Ensure a frontmatter block exists (create a minimal one only if truly absent).
let createdFM = false;
if (!text.startsWith("---")) {
  text = `---\n---\n\n` + text;
  createdFM = true;
}
const end = text.indexOf("\n---", 3);
if (end === -1) {
  console.error("error: frontmatter opened with --- but never closed.");
  process.exit(1);
}
let head = text.slice(0, end + 1); // up to and including newline before closing ---
const rest = text.slice(end + 1);  // starts with "---..."
let lines = head.split("\n");      // lines[0] === "---"

function findKey(key) {
  for (let i = 1; i < lines.length; i++) {
    const m = lines[i].match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (m && m[1] === key) return i;
  }
  return -1;
}
function listItems(ki) {
  // returns indices range [ki+1, j) of "  - item" lines following key at ki
  let j = ki + 1;
  const items = [];
  while (j < lines.length && /^\s*-\s+\S/.test(lines[j])) { items.push(lines[j]); j++; }
  return { items, end: j };
}

const log = [];

function setScalar(key, value) {
  const ki = findKey(key);
  const line = `${key}: ${quote(value)}`;
  if (ki === -1) {
    lines.splice(lines.length - (lines[lines.length - 1] === "" ? 1 : 0), 0, line);
    log.push(`+ ${line}`);
    return;
  }
  const { end: le } = listItems(ki);
  // replace key line + any list items it owned with a single scalar line
  lines.splice(ki, le - ki, line);
  log.push(`~ ${line}`);
}

function appendList(key, value) {
  const ki = findKey(key);
  if (ki === -1) {
    lines.splice(lines.length - (lines[lines.length - 1] === "" ? 1 : 0), 0, `${key}:`, `  - ${value}`);
    log.push(`+ ${key}: [+ ${value}]`);
    return;
  }
  const m = lines[ki].match(/^[\w-]+:\s*(.*)$/);
  const inline = m[1].trim();
  if (inline.startsWith("[") && inline.endsWith("]")) {
    const inner = inline.slice(1, -1).trim();
    const els = inner ? inner.split(",").map((s) => s.trim()) : [];
    if (els.some((e) => e.replace(/["']/g, "") === value)) { log.push(`= ${key} already has ${value}`); return; }
    els.push(value);
    lines[ki] = `${key}: [${els.join(", ")}]`;
    log.push(`~ ${key}: [+ ${value}]`);
    return;
  }
  const { items, end: le } = listItems(ki);
  if (items.some((it) => it.replace(/^\s*-\s+/, "").replace(/["']/g, "").trim() === value)) {
    log.push(`= ${key} already has ${value}`); return;
  }
  if (items.length) { lines.splice(le, 0, `  - ${value}`); }
  else { lines[ki] = `${key}:`; lines.splice(ki + 1, 0, `  - ${value}`); }
  log.push(`~ ${key}: [+ ${value}]`);
}

for (const pair of pairs) {
  const append = pair.includes("+=");
  const idx = append ? pair.indexOf("+=") : pair.indexOf("=");
  if (idx === -1) { console.error(`skip (no =): ${pair}`); continue; }
  const key = pair.slice(0, idx).trim();
  const value = pair.slice(idx + (append ? 2 : 1)).trim();
  if (append || LIST_KEYS.has(key) && false) appendList(key, value);
  else setScalar(key, value);
}

const out = lines.join("\n") + rest;
fs.writeFileSync(notePath + ".bak", fs.readFileSync(notePath));
fs.writeFileSync(notePath, out);
console.log(`${createdFM ? "created frontmatter; " : ""}backup: ${notePath}.bak`);
console.log(log.join("\n"));
