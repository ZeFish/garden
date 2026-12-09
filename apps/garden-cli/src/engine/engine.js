import {
  basename,
  comparableText,
  extractShortId,
  fileNameForSlug,
  missingDates,
  parseFrontmatter,
  parseNoteDate,
  planSync,
  publishState,
  resolveNoteSlug,
  serverFields,
  updateFrontmatter,
  withPolicy,
} from "../core/index.js";
import { createAttachments } from "./attachments.js";

// The sync engine. It decides with the core and acts through two ports, so the
// terminal and an editor run the very same code:
//
//   folder   the folder of notes: list, read, write (keeping a date), stat,
//           binary read/write, exists, findFile, backup. Paths are relative
//           to the folder, with "/".
//   garden  the HTTP client (see client.js).
//
// `policy`: "merge" (both ways, the newer copy wins, nothing is removed) or
// "local" (this folder wins on content, nothing is brought down).
// Nothing is ever removed online or locally: removal is not part of the engine yet.

export function createEngine({ folder, garden, policy = "merge" }) {
  const files = createAttachments({ folder, garden });
  const slugOf = (n) => n.slug || "~root";
  const titleOf = (fm, path) =>
    typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : basename(path).replace(/\.md$/i, "");

  async function readLocal() {
    const notes = [];
    for (const entry of await folder.list()) {
      const content = await folder.read(entry.path);
      const fm = parseFrontmatter(content);
      const inspected = await files.inspect(content, entry.path);
      notes.push({
        rel: entry.path,
        fm,
        text: comparableText(content, { localKey: inspected.key }),
        looseText: comparableText(content, { loose: true }),
        modifiedMs: parseNoteDate(fm.modified),
        blocked: inspected.missing.length ? `embeds file(s) that cannot be found: ${inspected.missing.join(", ")}` : null,
        mtimeMs: entry.mtimeMs,
        slug: resolveNoteSlug(entry.path, fm),
        shortId: extractShortId(fm["garden-short"]),
        title: titleOf(fm, entry.path),
      });
    }
    return notes;
  }

  async function readOnline() {
    const notes = await garden.index({ content: true });
    return notes.map((n) => {
      const has = typeof n.content === "string";
      return {
        ...n,
        text: has ? comparableText(n.content) : null,
        looseText: has ? comparableText(n.content, { loose: true }) : null,
        modifiedMs: has ? parseNoteDate(parseFrontmatter(n.content).modified) : null,
        content: undefined,
      };
    });
  }

  /** What a sync would do. Reads only; nothing is written or sent. */
  async function plan() {
    const online = await readOnline();
    const local = await readLocal();
    const hashOf = new Map(online.map((n) => [slugOf(n), n.hash]));
    const actions = withPolicy(planSync(local, online), policy).map((a) =>
      a.action === "update" ? { ...a, baseHash: hashOf.get(a.slug) } : a,
    );
    return { actions, fixes: serverFields(local, online), localCount: local.length, onlineCount: online.length, online };
  }

  /** Send one note. Returns { status: "published" | "skipped", … }; throws when the garden refuses. */
  async function pushNote(path, { baseHash, force } = {}) {
    let content = await folder.read(path);
    const st = await folder.stat(path);
    const fm = parseFrontmatter(content);
    const slug = resolveNoteSlug(path, fm);
    const title = titleOf(fm, path);

    const { synced, visibility, missing } = publishState(fm);
    if (!synced) {
      return {
        status: "skipped",
        path,
        reason: `needs publish: and visibility: (public, unlisted or private) in its front matter${missing ? ` — missing ${missing}` : ""}`,
      };
    }

    // The dates the garden sorts on: add the ones the file lacks. Writing them
    // is not a fresh edit, so the file keeps its own date.
    // The permalink is locked the same way, before the send: the garden then
    // stores what the file holds, so the two stay the same text.
    const stamp = missingDates(fm, { createdMs: st.birthMs || st.mtimeMs, modifiedMs: st.mtimeMs });
    if (!fm.permalink && slug !== "~root") stamp.permalink = slug;
    if (Object.keys(stamp).length > 0) {
      content = updateFrontmatter(content, stamp);
      await folder.write(path, content, { mtimeMs: st.mtimeMs });
    }

    // Local files go to the garden first (by content, so a repeat is free); the
    // copy we send points at the hosted files, the file in the folder keeps its own.
    const hosted = await files.host(content, path, slug);
    if (hosted.missing.length) {
      return { status: "skipped", path, reason: `embeds file(s) that cannot be found: ${hosted.missing.join(", ")}` };
    }

    const body = {
      content: updateFrontmatter(hosted.content, { visibility }),
      title,
      updated_at: new Date(st.mtimeMs).toISOString(),
    };
    if (baseHash) body.base_hash = baseHash;
    if (force) body.force = true;

    const res = await garden.putNote(slug, body);
    if (res.status === 409 && res.data.code === "stale") {
      throw new Error(
        `Not published: ${path} was changed online since your last push. Nothing was overwritten. Review the online version, then run with --force to overwrite.`,
      );
    }
    if (!res.ok) {
      throw new Error(`Publish failed for ${path} (${res.status}): ${res.data.error || res.statusText}`);
    }

    // The keys the garden owns (address, identity) are written as it gives them.
    const updates = { ...(res.data.frontmatter || {}) };
    const written = updateFrontmatter(content, updates);
    if (written !== content) await folder.write(path, written, { mtimeMs: st.mtimeMs });

    return { status: "published", path, slug, url: res.data.url || res.data.frontmatter?.["garden-url"] || slug };
  }

  /** Publish one file on request (`garden push`): refuses when the garden has a newer copy, unless forced. */
  async function push(path, { force } = {}) {
    const st = await folder.stat(path);
    const fm = parseFrontmatter(await folder.read(path));
    const slug = resolveNoteSlug(path, fm);
    const shortId = extractShortId(fm["garden-short"]);
    const online = await garden.index();
    const match = online.find((n) => (shortId && n.nano_id === shortId) || n.slug === slug);
    if (match && match.updated_at && !force) {
      const onlineMs = Date.parse(match.updated_at);
      if (Number.isFinite(onlineMs) && onlineMs > st.mtimeMs + 1000) {
        throw new Error(
          `Not published: ${path} was changed online after this file was last written. Nothing was overwritten. Review the online version, then run with --force to overwrite.`,
        );
      }
    }
    return pushNote(path, { force });
  }

  /** Write an online note into the folder. Refuses to replace a file unless `force`. */
  async function pullNote(slug, { to, force, entry } = {}) {
    const note = await garden.getNote(slug);
    const found = entry || (await garden.index()).find((n) => slugOf(n) === slug);
    const path = to || fileNameForSlug(slug);
    if ((await folder.exists(path)) && !force) {
      throw new Error(`Not written: ${basename(path)} already exists. Use --force to replace it.`);
    }
    // The server keeps the content as it was pushed, before the tools wrote their
    // own fields back. Restore them so the file keeps its identity.
    const fields = { ...(found?.frontmatter || {}), permalink: slug === "~root" ? "/" : slug };
    const withIds = updateFrontmatter(note.content || "", fields);
    // Hosted files come down next to the notes, so the folder works offline.
    const { content, downloaded } = await files.localize(withIds, path, "attachments");
    const mtime = note.updated_at ? new Date(note.updated_at).getTime() : NaN;
    await folder.write(path, content, Number.isFinite(mtime) ? { mtimeMs: mtime } : {});
    return { path, slug, downloaded };
  }

  /**
   * Carry out a plan. Each step reports itself; one failure does not stop the
   * others. The garden-owned front matter is written first, without touching a date.
   */
  async function apply(thePlan, { onResult, shouldStop } = {}) {
    const results = [];
    const report = (r) => {
      results.push(r);
      onResult?.(r);
    };

    for (const fix of thePlan.fixes || []) {
      try {
        const st = await folder.stat(fix.path);
        const text = await folder.read(fix.path);
        const next = updateFrontmatter(text, fix.fields);
        if (next !== text) await folder.write(fix.path, next, { mtimeMs: st.mtimeMs });
      } catch (err) {
        report({ action: "fix", path: fix.path, status: "failed", error: err.message });
      }
    }

    const entryOf = new Map(thePlan.online.map((n) => [slugOf(n), n]));
    for (const a of thePlan.actions) {
      if (shouldStop?.()) break;
      if (!["create", "update", "download", "pull"].includes(a.action)) continue;
      try {
        if (a.action === "download") {
          const r = await pullNote(a.slug, { to: a.path, entry: entryOf.get(a.slug) });
          report({ action: a.action, path: r.path, slug: a.slug, status: "done" });
        } else if (a.action === "pull") {
          // The online copy is newer: bring it down where the note lives, and keep
          // the version it replaces, so nothing is ever lost.
          await folder.backup(a.path);
          await pullNote(a.slug, { to: a.path, force: true, entry: entryOf.get(a.slug) });
          report({ action: a.action, path: a.path, slug: a.slug, status: "done" });
        } else {
          const r = await pushNote(a.path, { baseHash: policy === "local" ? undefined : a.baseHash, force: policy === "local" });
          report({ action: a.action, path: a.path, slug: a.slug, status: r.status === "published" ? "done" : "skipped", url: r.url, reason: r.reason });
        }
      } catch (err) {
        report({ action: a.action, path: a.path, slug: a.slug, status: "failed", error: err.message });
      }
    }
    return results;
  }

  return { plan, apply, push, pullNote, readLocal };
}
