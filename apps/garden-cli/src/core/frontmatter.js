// Front matter: read, write, and the garden's short id. Pure: no Node, no I/O.

/**
 * Parse simple YAML frontmatter keys from a markdown file.
 */
export function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return {};

  const fm = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (val === "true") fm[key] = true;
    else if (val === "false") fm[key] = false;
    else fm[key] = val;
  }
  return fm;
}

/**
 * Update or remove top-level scalar YAML frontmatter keys in a markdown string.
 */
export function updateFrontmatter(content, updates = {}, removals = []) {
  const removeSet = new Set(removals);
  const updateKeys = Object.keys(updates).filter(
    (k) => updates[k] !== undefined && updates[k] !== null && updates[k] !== "",
  );
  const match = content.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)([\s\S]*)$/);

  if (!match) {
    if (updateKeys.length === 0) return content;
    const added = updateKeys.map((k) => `${k}: ${updates[k]}`).join("\n");
    return `---\n${added}\n---\n${content}`;
  }

  const [, open, body, close, rest] = match;
  const eol = open.includes("\r\n") ? "\r\n" : "\n";
  const lines = body.split(/\r?\n/);
  const seen = new Set();
  const nextLines = [];

  for (const line of lines) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      if (removeSet.has(key)) continue;
      if (updateKeys.includes(key)) {
        nextLines.push(`${key}: ${updates[key]}`);
        seen.add(key);
        continue;
      }
    }
    nextLines.push(line);
  }

  for (const key of updateKeys) {
    if (!seen.has(key)) {
      nextLines.push(`${key}: ${updates[key]}`);
    }
  }

  return `${open}${nextLines.join(eol)}${close}${rest}`;
}

export function extractShortId(shortUrl) {
  if (!shortUrl) return null;
  const m = String(shortUrl).match(/stnd\.gd\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

// A protected note: the garden stores `password: __protected__` in place of the
// word and keeps only its hash; sending the sentinel back keeps that hash. So
// the word lives in one place only, the local file.
export const PASSWORD_SENTINEL = "__protected__";
const FRONT = /^(﻿?---\r?\n)([\s\S]*?)(\r?\n---)/;
const PASSWORD = /^password[ \t]*:[ \t]*(.*?)[ \t]*$/m;
const bare = (v) => v.trim().replace(/^["']|["']$/g, "");

/** The note as the garden stores it: the password, if any, as the sentinel. */
export function protectPassword(content) {
  const m = String(content).match(FRONT);
  const p = m?.[2].match(PASSWORD);
  if (!p || !bare(p[1])) return String(content);
  return String(content).replace(m[2], () => m[2].replace(p[0], () => `password: ${PASSWORD_SENTINEL}`));
}

/** A note coming down keeps the local word in place of the garden's sentinel. */
export function restorePassword(localContent, onlineContent) {
  const l = String(localContent || "").match(FRONT);
  const r = String(onlineContent || "").match(FRONT);
  const lp = l?.[2].match(PASSWORD);
  const rp = r?.[2].match(PASSWORD);
  if (!lp || !rp || bare(rp[1]) !== PASSWORD_SENTINEL) return onlineContent;
  if (!bare(lp[1]) || bare(lp[1]) === PASSWORD_SENTINEL) return onlineContent;
  return onlineContent.replace(r[2], () => r[2].replace(rp[0], () => lp[0]));
}
