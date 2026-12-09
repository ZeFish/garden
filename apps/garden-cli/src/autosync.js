import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { runPull } from "./account.js";
import { createResolver, inspectAttachments } from "./attachments.js";
import { resolveCredentials, runPush } from "./publish.js";
import {
  comparableText,
  extractShortId,
  parseFrontmatter,
  parseNoteDate,
  planSync,
  publishState,
  resolveNoteSlug,
  updateFrontmatter,
  serverFields,
} from "./core/index.js";

// `garden sync`. The server is the record: its index says what
// is online and when it was last written. Each local note is compared with that
// index and sorted into a plan. Preview by default; `--apply` uploads what is
// only local, downloads what is only online, and updates what is older on one
// side. Conflicts are reported and never overwritten. Nothing is ever deleted.

const SKIP_DIRS = new Set([".git", "node_modules", ".trash", ".garden"]);

/** Markdown files under a folder, skipping hidden and tool folders. */
export function walkNotes(rootDir) {
  const out = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || SKIP_DIRS.has(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".md")) {
        out.push({ full, rel: relative(rootDir, full).replace(/\\/g, "/") });
      }
    }
  })(rootDir);
  return out;
}

export function wantsPublish(fm, today) {
  return publishState(fm, today).synced;
}


function readLocal(dir) {
  const resolver = createResolver(dir);
  return walkNotes(dir).map(({ full, rel }) => {
    const content = readFileSync(full, "utf8");
    const fm = parseFrontmatter(content);
    const files = inspectAttachments(content, full, resolver);
    return {
      rel,
      full,
      fm,
      text: comparableText(content, { localKey: files.key }),
      looseText: comparableText(content, { loose: true }),
      modifiedMs: parseNoteDate(fm.modified),
      blocked: files.missing.length ? `embeds file(s) that cannot be found: ${files.missing.join(", ")}` : null,
      mtimeMs: statSync(full).mtimeMs,
      slug: resolveNoteSlug(full, fm),
      shortId: extractShortId(fm["garden-short"]),
      title: typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : rel,
    };
  });
}

async function fetchIndex(apiUrl, apiKey) {
  const res = await fetch(`${apiUrl}/publish?includeContent=true`, { headers: { "x-api-key": apiKey } });
  if (!res.ok) {
    throw new Error(`Could not read the online index (${res.status}). Nothing was changed.`);
  }
  const data = await res.json().catch(() => ({}));
  const notes = Array.isArray(data.notes) ? data.notes : [];
  return notes.map((n) => ({
    ...n,
    text: typeof n.content === "string" ? comparableText(n.content) : null,
    looseText: typeof n.content === "string" ? comparableText(n.content, { loose: true }) : null,
    modifiedMs: typeof n.content === "string" ? parseNoteDate(parseFrontmatter(n.content).modified) : null,
    content: undefined,
  }));
}

const LABEL = {
  create: "create",
  update: "update",
  current: "up to date",
  pull: "pull",
  conflict: "CONFLICT",
  blocked: "BLOCKED",
  download: "download",
};

/**
 * garden sync [dir] [--apply] [--json] — show the plan; with --apply, create and
 * update. Conflicts and deletions are never applied from here.
 */
export async function runAutoSync(args = []) {
  const flags = new Set(args.filter((a) => a.startsWith("-")));
  const positional = args.filter((a) => !a.startsWith("-"));
  const dir = resolve(positional[0] || process.cwd());
  if (!existsSync(dir)) throw new Error(`Folder not found: ${dir}`);

  const { apiKey, apiUrl } = resolveCredentials({});
  const online = await fetchIndex(apiUrl, apiKey);
  const local = readLocal(dir);
  const plan = planSync(local, online);
  const fixes = serverFields(local, online);

  if (flags.has("--json")) {
    console.log(JSON.stringify(plan, null, 2));
    return plan;
  }

  const counts = {};
  for (const a of plan) counts[a.action] = (counts[a.action] || 0) + 1;
  console.log(`Garden sync — ${dir}`);
  console.log(`Local: ${local.length} note(s) · Online: ${online.length} note(s)`);
  const showAll = args.includes("--all");
  for (const a of plan) {
    if (a.action === "current") continue;
    if (a.action === "download" && !showAll) continue;
    const where = a.path || a.slug;
    console.log(`  ${LABEL[a.action].padEnd(12)}  ${where}${a.reason ? ` — ${a.reason}` : ""}`);
  }
  if (!showAll && counts.download) {
    console.log(`  (${counts.download} note(s) to download not listed; add --all to list them)`);
  }
  if (fixes.length) console.log(`  (${fixes.length} note(s) with front matter the garden owns to update)`);
  console.log(
    `\nSummary: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing to do"}`,
  );

  if (!flags.has("--apply")) {
    if ((counts.create || 0) + (counts.update || 0) + (counts.download || 0) + (counts.pull || 0) > 0) {
      console.log("\nPreview only. Run again with --apply to upload, download and update. Nothing is deleted.");
    }
    return plan;
  }

  // The keys the garden owns are its to say. Writing them is not an edit: the
  // file keeps its date, and `modified` is not touched.
  for (const f of fixes) {
    const full = join(dir, f.path);
    const before = statSync(full);
    const text = readFileSync(full, "utf8");
    const next = updateFrontmatter(text, f.fields);
    if (next !== text) {
      writeFileSync(full, next, "utf8");
      utimesSync(full, before.atime, before.mtime);
    }
  }
  if (fixes.length) console.log(`Updated the garden's front matter in ${fixes.length} note(s).`);

  const failures = [];
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  for (const a of plan) {
    if (!["create", "update", "download", "pull"].includes(a.action)) continue;
    try {
      if (a.action === "download") {
        await runPull([a.slug, "--out", dir]);
      } else if (a.action === "pull") {
        // The online copy is newer: bring it down where the note lives, and keep
        // the version it replaces, so nothing is ever lost.
        const target = join(dir, a.path);
        const kept = join(dir, ".garden", "backups", stamp, a.path);
        mkdirSync(dirname(kept), { recursive: true });
        copyFileSync(target, kept);
        await runPull([a.slug, "--to", target, "--force"]);
      } else {
        await runPush([join(dir, a.path), "--root", dir, "--force"]);
      }
    } catch (err) {
      failures.push({ path: a.path, error: err.message });
      console.log(`  failed: ${a.path} — ${err.message}`);
    }
  }
  const done = (counts.create || 0) + (counts.update || 0) + (counts.download || 0) + (counts.pull || 0);
  console.log(`\nApplied: ${done - failures.length} · Failed: ${failures.length}`);
  return plan;
}
