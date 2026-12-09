import { existsSync, readFileSync, utimesSync, writeFileSync, statSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { slugify } from "@stnd/utils";
import { parseFrontmatter, resolveVaultPath } from "./sync.js";
import { readCredentials } from "./login.js";

const DEFAULT_API_URL = "https://standard.garden/api";
const PLUGIN_DATA_REL = join(
  ".obsidian",
  "plugins",
  "standard-garden",
  "data.json",
);

/**
 * Resolve API credentials from flags, env vars, or Obsidian plugin data.json.
 */
export function resolveCredentials(options = {}) {
  let apiKey =
    options.key ||
    process.env.STANDARD_GARDEN_API_KEY ||
    process.env.STND_API_KEY ||
    "";
  let apiUrl =
    options.url ||
    process.env.STANDARD_GARDEN_API_URL ||
    "";

  // A login saved by `garden login` on this computer, before any Obsidian data.
  if (!apiKey) {
    const saved = readCredentials();
    if (saved) {
      apiKey = saved.apiKey;
      if (!apiUrl && saved.apiUrl) apiUrl = saved.apiUrl;
    }
  }

  const vaultDir = resolveVaultPath(options.vault);
  if (vaultDir) {
    const dataPath = join(vaultDir, PLUGIN_DATA_REL);
    if (existsSync(dataPath)) {
      try {
        const data = JSON.parse(readFileSync(dataPath, "utf8"));
        if (!apiKey && data.apiKey) apiKey = data.apiKey;
        if (!apiUrl && data.apiUrl) apiUrl = data.apiUrl;
      } catch {
        // Ignore malformed plugin data and fall back to defaults
      }
    }
  }

  if (!apiUrl) apiUrl = DEFAULT_API_URL;
  apiUrl = apiUrl.replace(/\/+$/, "");

  if (!apiKey) {
    throw new Error(
      "Not signed in. Run `garden login`, or set STANDARD_GARDEN_API_KEY.",
    );
  }

  return { apiKey, apiUrl, vaultDir };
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

function toVaultRelPath(vaultDir, absPath) {
  if (!vaultDir || !absPath) return null;
  const rel = relative(vaultDir, absPath).replace(/\\/g, "/");
  if (!rel || rel.startsWith("..")) return null;
  return rel;
}

/**
 * Update or prune entries in Obsidian's standard-garden plugin onlineLedger.
 */
export function syncOnlineLedger(vaultDir, action, { id, slug, title, relPath } = {}) {
  if (!vaultDir) return false;
  const dataPath = join(vaultDir, PLUGIN_DATA_REL);
  if (!existsSync(dataPath)) return false;

  let data;
  try {
    data = JSON.parse(readFileSync(dataPath, "utf8"));
  } catch {
    return false;
  }

  if (!data.onlineLedger || typeof data.onlineLedger !== "object") {
    data.onlineLedger = {};
  }

  let changed = false;
  const ledger = data.onlineLedger;

  if (action === "upsert") {
    // Remove stale entries pointing to the same path or slug under a different id
    for (const [entryId, entry] of Object.entries(ledger)) {
      if (id && entryId === id) continue;
      if (
        (relPath && entry?.path === relPath) ||
        (slug && entry?.slug === slug)
      ) {
        delete ledger[entryId];
        changed = true;
      }
    }
    if (id) {
      const next = { slug, title, path: relPath || "" };
      const prev = ledger[id];
      if (
        !prev ||
        prev.slug !== next.slug ||
        prev.title !== next.title ||
        prev.path !== next.path
      ) {
        ledger[id] = next;
        changed = true;
      }
    }
  } else if (action === "remove") {
    for (const [entryId, entry] of Object.entries(ledger)) {
      if (
        (id && entryId === id) ||
        (relPath && entry?.path === relPath) ||
        (slug && entry?.slug === slug)
      ) {
        delete ledger[entryId];
        changed = true;
      }
    }
  }

  if (changed) {
    writeFileSync(dataPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  }
  return changed;
}

function parseCliArgs(args) {
  const targets = [];
  const options = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--key" && args[i + 1]) {
      options.key = args[++i];
    } else if (arg === "--url" && args[i + 1]) {
      options.url = args[++i];
    } else if (arg === "--vault" && args[i + 1]) {
      options.vault = args[++i];
    } else if (arg === "--force") {
      options.force = true;
    } else if (!arg.startsWith("-")) {
      targets.push(arg);
    }
  }

  return { targets, options };
}

export function resolveNoteSlug(filePath, fm) {
  const permalink = fm.permalink;
  if (permalink === "/") return "~root";
  if (typeof permalink === "string" && permalink.trim()) {
    return permalink.trim().replace(/^\/+|\/+$/g, "");
  }
  const stem = basename(filePath, ".md");
  return slugify(stem);
}

async function fetchOnlineIndex(apiUrl, apiKey) {
  const res = await fetch(`${apiUrl}/publish`, { headers: { "x-api-key": apiKey } });
  if (!res.ok) {
    throw new Error(`Could not read the online index (${res.status}). Nothing was published.`);
  }
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.notes) ? data.notes : [];
}

/**
 * Push one or more local markdown files to Standard Garden via PUT /api/publish/:slug.
 */
export async function runPush(args) {
  const { targets, options } = parseCliArgs(args);
  if (targets.length === 0) {
    throw new Error("Usage: garden push <file.md...> [--key <api_key>]");
  }

  const { apiKey, apiUrl, vaultDir } = resolveCredentials(options);
  // The online index: one request, then each file is matched by its short id
  // (garden-short) or its slug. No local state: the server is the record.
  const online = await fetchOnlineIndex(apiUrl, apiKey);

  for (const target of targets) {
    const absPath = resolve(target);
    if (!existsSync(absPath)) {
      throw new Error(`File not found: ${absPath}`);
    }

    const content = readFileSync(absPath, "utf8");
    const fm = parseFrontmatter(content);
    const slug = resolveNoteSlug(absPath, fm);
    const title =
      typeof fm.title === "string" && fm.title.trim()
        ? fm.title.trim()
        : basename(absPath, ".md");

    // Sync rule: the file's modification date is what the server stores as
    // updated_at. If the online copy is newer than this file, it was edited
    // online (or on another device) since this file was last written: refuse.
    const localMs = statSync(absPath).mtimeMs;
    const localShortId = extractShortId(fm["garden-short"]);
    const match = online.find((n) => (localShortId && n.nano_id === localShortId) || n.slug === slug);
    if (match && match.updated_at && !options.force) {
      const onlineMs = Date.parse(match.updated_at);
      if (Number.isFinite(onlineMs) && onlineMs > localMs + 1000) {
        throw new Error(
          `Not published: ${target} was changed online after this file was last written. Nothing was overwritten. Review the online version, then run with --force to overwrite.`,
        );
      }
    }

    const body = { content, title, updated_at: new Date(localMs).toISOString() };
    if (options.force) body.force = true;

    const res = await fetch(`${apiUrl}/publish/${encodeURIComponent(slug)}`, {
      method: "PUT",
      headers: {
        "x-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 409 && data.code === "stale") {
      throw new Error(
        `Not published: ${target} was changed online since your last push. Nothing was overwritten. Review the online version, then run with --force to overwrite.`,
      );
    }
    if (!res.ok) {
      throw new Error(
        `Publish failed for ${target} (${res.status}): ${data.error || res.statusText}`,
      );
    }


    const shortId = data.nano_id || extractShortId(fm["garden-short"]);
    const fmUpdates = {};
    if (data.url) fmUpdates["garden-url"] = data.url;
    if (data.nano_id) fmUpdates["garden-short"] = `https://stnd.gd/${data.nano_id}`;
    if (!fm.permalink && slug !== "~root") fmUpdates.permalink = slug;

    const updatedContent = updateFrontmatter(content, fmUpdates);
    if (updatedContent !== content) {
      writeFileSync(absPath, updatedContent, "utf8");
      // Rewriting our own frontmatter must not look like a fresh local edit:
      // keep the file's date equal to the one the server now holds.
      const t = new Date(localMs);
      utimesSync(absPath, t, t);
    }

    syncOnlineLedger(vaultDir, "upsert", {
      id: shortId,
      slug,
      title,
      relPath: toVaultRelPath(vaultDir, absPath),
    });

    console.log(`Published: ${target} -> ${data.url || slug}`);
  }
}

/**
 * Unpublish one or more notes (by markdown file path or slug) via DELETE /api/publish/:slug.
 */
export async function runUnpublish(args) {
  const { targets, options } = parseCliArgs(args);
  if (targets.length === 0) {
    throw new Error(
      "Usage: garden unpublish <file.md | slug...> [--key <api_key>]",
    );
  }

  const { apiKey, apiUrl, vaultDir } = resolveCredentials(options);

  for (const target of targets) {
    let slug = target.trim().replace(/^\/+|\/+$/g, "");
    const absPath = resolve(target);
    const isLocalFile = target.endsWith(".md") && existsSync(absPath);
    let content = null;
    let fm = {};

    if (isLocalFile) {
      content = readFileSync(absPath, "utf8");
      fm = parseFrontmatter(content);
      slug = resolveNoteSlug(absPath, fm);
    } else if (target === "/") {
      slug = "~root";
    }

    const res = await fetch(`${apiUrl}/publish/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: {
        "x-api-key": apiKey,
      },
    });

    const data = await res.json().catch(() => ({}));
    const alreadyGone = res.status === 404;
    if (!res.ok && !alreadyGone) {
      throw new Error(
        `Unpublish failed for ${target} (${res.status}): ${data.error || res.statusText}`,
      );
    }

    if (isLocalFile && content !== null) {
      const cleaned = updateFrontmatter(content, {}, [
        "garden-url",
        "garden-short",
      ]);
      if (cleaned !== content) {
        writeFileSync(absPath, cleaned, "utf8");
      }
    }

    syncOnlineLedger(vaultDir, "remove", {
      id: extractShortId(fm["garden-short"]),
      slug,
      relPath: isLocalFile ? toVaultRelPath(vaultDir, absPath) : null,
    });

    if (alreadyGone) {
      console.log(`Already unpublished (404), cleaned local state: ${target} (${slug})`);
    } else {
      console.log(`Unpublished: ${target} (${slug})`);
    }
  }
}
