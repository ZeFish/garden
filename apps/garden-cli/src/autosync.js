import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseFrontmatter } from "./frontmatter.js";
import { fileNameForSlug, runPull } from "./account.js";
import {
  extractShortId,
  resolveCredentials,
  resolveNoteSlug,
  runPush,
} from "./publish.js";

// `garden sync`. The server is the record: its index says what
// is online and when it was last written. Each local note is compared with that
// index and sorted into a plan. Preview by default; `--apply` uploads what is
// only local, downloads what is only online, and updates what is older on one
// side. Conflicts are reported and never overwritten. Nothing is ever deleted.

const SKIP_DIRS = new Set([".git", "node_modules", ".trash", ".garden"]);
const TOLERANCE_MS = 1000;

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

/** Whether a note's front matter says it should be online today. */
export function wantsPublish(fm, today = new Date().toISOString().slice(0, 10)) {
  if (fm.publish === true) return true;
  if (typeof fm.publish === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fm.publish)) {
    return fm.publish <= today;
  }
  return false;
}

/**
 * Pure: turn local notes and the online index into a plan.
 *
 * `local` is [{ rel, fm, mtimeMs, slug, shortId, title }], `online` is the
 * server's index [{ nano_id, slug, title, updated_at }].
 */
export function planSync(local, online) {
  // The home note comes back with an empty slug; its real slug is "~root".
  const slugOf = (n) => n.slug || "~root";
  const byId = new Map();
  const bySlug = new Map();
  for (const n of online) {
    if (n.nano_id) byId.set(n.nano_id, n);
    bySlug.set(slugOf(n), n);
  }

  const actions = [];
  const matchedOnline = new Set();

  for (const note of local) {
    const match =
      (note.shortId && byId.get(note.shortId)) || bySlug.get(note.slug) || null;
    const publishing = wantsPublish(note.fm);

    if (!match) {
      if (publishing) actions.push({ action: "create", path: note.rel, slug: note.slug, title: note.title });
      continue;
    }
    matchedOnline.add(match.nano_id || slugOf(match));

    // Only an explicit "off" (publish: false, or a future date) is a reason to
    // report. A note that simply has no publish: line is compared by date.
    const declaredOff = note.fm.publish !== undefined && note.fm.publish !== "" && !publishing;
    if (declaredOff) {
      // Online, but the file says it should not be. Reported, never removed here.
      const reason =
        typeof note.fm.publish === "string"
          ? `online, but its publish date is ${note.fm.publish}`
          : "online, but its publish: is off";
      actions.push({ action: "unpublish-candidate", path: note.rel, slug: slugOf(match), title: note.title, reason });
      continue;
    }

    const onlineMs = Date.parse(match.updated_at);
    if (!Number.isFinite(onlineMs)) {
      actions.push({ action: "update", path: note.rel, slug: slugOf(match), title: note.title });
    } else if (onlineMs > note.mtimeMs + TOLERANCE_MS) {
      actions.push({
        action: "conflict",
        path: note.rel,
        slug: slugOf(match),
        title: note.title,
        reason: "changed online after this file was last written",
      });
    } else if (note.mtimeMs > onlineMs + TOLERANCE_MS) {
      actions.push({ action: "update", path: note.rel, slug: slugOf(match), title: note.title });
    } else {
      actions.push({ action: "current", path: note.rel, slug: slugOf(match), title: note.title });
    }
  }

  for (const n of online) {
    if (!matchedOnline.has(n.nano_id || slugOf(n))) {
      const slug = slugOf(n);
      actions.push({ action: "download", path: fileNameForSlug(slug), slug, title: n.title || slug, nano_id: n.nano_id || null });
    }
  }

  return actions;
}

function readLocal(dir) {
  return walkNotes(dir).map(({ full, rel }) => {
    const content = readFileSync(full, "utf8");
    const fm = parseFrontmatter(content);
    return {
      rel,
      full,
      fm,
      mtimeMs: statSync(full).mtimeMs,
      slug: resolveNoteSlug(full, fm),
      shortId: extractShortId(fm["garden-short"]),
      title: typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : rel,
    };
  });
}

async function fetchIndex(apiUrl, apiKey) {
  const res = await fetch(`${apiUrl}/publish`, { headers: { "x-api-key": apiKey } });
  if (!res.ok) {
    throw new Error(`Could not read the online index (${res.status}). Nothing was changed.`);
  }
  const data = await res.json().catch(() => ({}));
  return Array.isArray(data.notes) ? data.notes : [];
}

const LABEL = {
  create: "create",
  update: "update",
  current: "up to date",
  conflict: "CONFLICT",
  "unpublish-candidate": "online but not marked for publish (left alone)",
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
  console.log(
    `\nSummary: ${Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing to do"}`,
  );

  if (!flags.has("--apply")) {
    if ((counts.create || 0) + (counts.update || 0) + (counts.download || 0) > 0) {
      console.log("\nPreview only. Run again with --apply to upload, download and update. Nothing is deleted.");
    }
    return plan;
  }

  const failures = [];
  for (const a of plan) {
    if (!["create", "update", "download"].includes(a.action)) continue;
    try {
      if (a.action === "download") {
        await runPull([a.slug, "--out", dir]);
      } else {
        await runPush([join(dir, a.path)]);
      }
    } catch (err) {
      failures.push({ path: a.path, error: err.message });
      console.log(`  failed: ${a.path} — ${err.message}`);
    }
  }
  const done = (counts.create || 0) + (counts.update || 0) + (counts.download || 0);
  console.log(`\nApplied: ${done - failures.length} · Failed: ${failures.length}`);
  return plan;
}
