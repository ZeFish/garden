import {
  basename,
  comparableText,
  dirname,
  expandEmbeds,
  extractShortId,
  fileNameForSlug,
  missingDates,
  parseFrontmatter,
  parseNoteDate,
  planSync,
  publishState,
  resolveNoteSlug,
  restorePassword,
  serverFields,
  updateFrontmatter,
  withPolicy,
} from "../core/index.js";
import { createAttachments, formatStamp } from "./attachments.js";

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
// A note online that no longer says to publish (no `publish`, or no `visibility`)
// is taken offline; the garden keeps it 30 days. No file is ever removed locally.

export function createEngine({ folder, garden, policy = "merge" }) {
  const files = createAttachments({ folder, garden });
  const slugOf = (n) => n.slug || "~root";
  const titleOf = (fm, path) =>
    typeof fm.title === "string" && fm.title.trim() ? fm.title.trim() : basename(path).replace(/\.md$/i, "");

  // A note embedded by another: found by name among the folder's notes (a name,
  // or the end of a path), the one beside the embedding note first, else the
  // shortest path. Read with its date.
  let noteList = null;
  const readEmbedded = (from) => async (name) => {
    noteList ||= await folder.list();
    const want = `${name}.md`.toLowerCase().replace(/^\/+/, "");
    const hits = noteList
      .map((e) => e.path)
      .filter((p) => p !== from && (p.toLowerCase() === want || p.toLowerCase().endsWith(`/${want}`)));
    if (!hits.length) return null;
    const near = hits.find((p) => dirname(p) === dirname(from));
    const file = near || hits.sort((a, b) => a.length - b.length)[0];
    return { id: file, text: await folder.read(file), mtimeMs: (await folder.stat(file)).mtimeMs };
  };

  async function readNote(path, mtimeMs) {
    const content = await folder.read(path);
    const fm = parseFrontmatter(content);
    const base = {
      rel: path,
      fm,
      mtimeMs,
      slug: resolveNoteSlug(path, fm),
      shortId: extractShortId(fm["garden-short"]),
      title: titleOf(fm, path),
    };
    // A note that does not publish only keeps its address from being taken: its
    // text is never compared, so its files are not read (a journal of photos
    // would cost seconds for nothing).
    if (!publishState(fm).synced) return { ...base, text: null, looseText: null, modifiedMs: null, blocked: null };
    // What is sent is the text with its embedded notes in it; that is what the
    // online copy holds, so that is what is compared. Changing an embedded note
    // changes the embedding one, so its dates follow the newest of them.
    const expanded = await expandEmbeds(content, readEmbedded(path), { self: path });
    const newest = Math.max(0, ...expanded.deps.map((d) => d.mtimeMs));
    const inspected = await files.inspect(expanded.content, path);
    return {
      ...base,
      mtimeMs: Math.max(mtimeMs, newest),
      embeds: expanded.deps.length,
      text: comparableText(expanded.content, { localKey: inspected.key, slug: base.slug }),
      looseText: comparableText(expanded.content, { loose: true, slug: base.slug }),
      modifiedMs: newest ? Math.max(parseNoteDate(fm.modified) ?? 0, newest) : parseNoteDate(fm.modified),
      blocked: inspected.missing.length ? `embeds file(s) that cannot be found: ${inspected.missing.join(", ")}` : null,
    };
  }

  async function readLocal() {
    noteList = null;
    const notes = [];
    for (const entry of await folder.list()) notes.push(await readNote(entry.path, entry.mtimeMs));
    return notes;
  }

  const comparable = (n) => {
    const has = typeof n.content === "string";
    return {
      ...n,
      text: has ? comparableText(n.content, { slug: slugOf(n) }) : null,
      looseText: has ? comparableText(n.content, { loose: true, slug: slugOf(n) }) : null,
      modifiedMs: has ? parseNoteDate(parseFrontmatter(n.content).modified) : null,
      content: undefined,
    };
  };

  async function readOnline() {
    return (await garden.index({ content: true })).map(comparable);
  }

  // A pull writes the online text into the file, where an embed would become
  // the text it stands for. A note that embeds others is therefore never pulled
  // by itself: it is a conflict for the person (or, under the policy "local",
  // this folder wins and the online copy is replaced).
  const keepEmbeds = (actions, local) => {
    const embeds = new Map(local.map((n) => [n.rel, n.embeds || 0]));
    return actions.map((a) =>
      a.action === "pull" && embeds.get(a.path)
        ? { ...a, action: "conflict", reason: "embeds other notes and the online copy is newer: pulling would replace the embeds with their text" }
        : a,
    );
  };

  /** What a sync would do. Reads only; nothing is written or sent. */
  async function plan() {
    const online = await readOnline();
    const local = await readLocal();
    const deleted = (await garden.deleted?.().catch(() => [])) || [];
    const hashOf = new Map(online.map((n) => [slugOf(n), n.hash]));
    const actions = withPolicy(keepEmbeds(planSync(local, online, { deleted }), local), policy).map((a) =>
      a.action === "update" ? { ...a, baseHash: hashOf.get(a.slug) } : a,
    );
    return { actions, fixes: serverFields(local, online), localCount: local.length, onlineCount: online.length, online };
  }

  /** Send one note. Returns { status: "published" | "skipped", … }; throws when the garden refuses. */
  async function pushNote(path, { baseHash, force } = {}) {
    noteList = null;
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
    const expanded = await expandEmbeds(content, readEmbedded(path), { self: path });
    const newest = Math.max(0, ...expanded.deps.map((d) => d.mtimeMs));
    const hosted = await files.host(expanded.content, path, slug);
    if (hosted.missing.length) {
      return { status: "skipped", path, reason: `embeds file(s) that cannot be found: ${hosted.missing.join(", ")}` };
    }

    const body = {
      content: updateFrontmatter(hosted.content, { visibility }),
      title,
      updated_at: new Date(Math.max(st.mtimeMs, newest)).toISOString(),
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

  /**
   * Where one note stands, by the same rule as a whole sync: one GET for the
   * index, one for the note. `online` is the garden's full answer for it (with
   * its content), or null when it is not online.
   */
  async function status(path) {
    noteList = null;
    const st = await folder.stat(path);
    const note = await readNote(path, st.mtimeMs);
    const match = (await garden.index()).find(
      (n) => (note.shortId && n.nano_id === note.shortId) || slugOf(n) === note.slug,
    );
    const online = match ? { ...match, ...(await garden.getNote(slugOf(match))) } : null;
    const deleted = online ? [] : (await garden.deleted?.().catch(() => [])) || [];
    const [action] = withPolicy(keepEmbeds(planSync([note], online ? [comparable(online)] : [], { deleted }), [note]), policy).filter(
      (a) => a.path === path,
    );
    return { action: "none", path, slug: note.slug, ...action, baseHash: match?.hash, online };
  }

  /** Publish one file on request: refuses when the garden has a newer copy, unless forced. */
  async function push(path, { force } = {}) {
    if (!force) {
      const s = await status(path);
      if (s.action === "pull" || s.action === "conflict") {
        throw new Error(
          `Not published: ${path} was changed online after this file was last written (${s.reason}). Nothing was overwritten. Review the online version, then run with --force to overwrite.`,
        );
      }
      return pushNote(path, { baseHash: s.baseHash });
    }
    return pushNote(path, { force });
  }

  /** Replace a file with its online copy, keeping the version it replaces. */
  async function pull(path, slug, entry) {
    await folder.backup(path);
    return pullNote(slug, { to: path, force: true, entry });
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
    // The garden never gives the password back: the file keeps its own word.
    const previous = (await folder.exists(path)) ? await folder.read(path) : "";
    const withIds = restorePassword(previous, updateFrontmatter(note.content || "", fields));
    // Hosted files come down where the editor keeps its files (its
    // attachment folder, with its date prefix), so the folder works offline and stays tidy.
    // The prefix is the note's own date, so pulling it again names the files the same.
    const settings = folder.attachmentSettings ? await folder.attachmentSettings() : {};
    const moment = note.updated_at ? new Date(note.updated_at) : new Date();
    const prefix = settings.stamp ? `${formatStamp(settings.stamp, Number.isNaN(+moment) ? new Date() : moment)}_` : "";
    const { content, downloaded, failed } = await files.localize(withIds, path, settings.dir || "attachments", { prefix });
    const mtime = note.updated_at ? new Date(note.updated_at).getTime() : NaN;
    await folder.write(path, content, Number.isFinite(mtime) ? { mtimeMs: mtime } : {});
    return { path, slug, downloaded, failed };
  }

  /**
   * Carry out a plan. Each step reports itself; one failure does not stop the
   * others. The garden-owned front matter is written first, without touching a date.
   */
  const warn = (r) => (r.failed?.length ? { warning: `${r.failed.length} file(s) not downloaded, linked online instead: ${r.failed.map((f) => f.error).join("; ")}` } : {});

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
      if (!["create", "update", "download", "pull", "unpublish"].includes(a.action)) continue;
      try {
        if (a.action === "unpublish") {
          await garden.removeNote(a.slug);
          // The note is no longer online: forget the addresses it was given.
          const text = await folder.read(a.path);
          const st = await folder.stat(a.path);
          const next = updateFrontmatter(text, {}, ["garden-url", "garden-short"]);
          if (next !== text) await folder.write(a.path, next, { mtimeMs: st.mtimeMs });
          report({ action: a.action, path: a.path, slug: a.slug, status: "done" });
        } else if (a.action === "download") {
          const r = await pullNote(a.slug, { to: a.path, entry: entryOf.get(a.slug) });
          report({ action: a.action, path: r.path, slug: a.slug, status: "done", ...warn(r) });
        } else if (a.action === "pull") {
          // The online copy is newer: bring it down where the note lives, and keep
          // the version it replaces, so nothing is ever lost.
          const r = await pull(a.path, a.slug, entryOf.get(a.slug));
          report({ action: a.action, path: a.path, slug: a.slug, status: "done", ...warn(r) });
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

  return { plan, apply, status, push, pull, pullNote, readLocal };
}
