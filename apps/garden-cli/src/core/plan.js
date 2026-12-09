// The sync plan: local notes against the online index. Pure: no Node, no I/O.
import { publishState } from "./rules.js";
import { fileNameForSlug } from "./identity.js";

// File and server clocks differ by up to a second; closer than that is "the same".
export const TOLERANCE_MS = 1000;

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
  const BLOCKED = "has local images the CLI cannot upload yet; uploading would replace the hosted ones with broken links";
  // An upload of a note with local images is blocked, never sent.
  const upload = (note, slug, action) =>
    note.hasImages
      ? { action: "blocked", path: note.rel, slug, title: note.title, reason: BLOCKED }
      : { action, path: note.rel, slug, title: note.title };

  for (const note of local) {
    const match =
      (note.shortId && byId.get(note.shortId)) || bySlug.get(note.slug) || null;
    const { synced } = publishState(note.fm);

    if (!match) {
      if (synced) actions.push(upload(note, note.slug, "create"));
      continue;
    }
    matchedOnline.add(match.nano_id || slugOf(match));

    // Not synced (publish absent or false): this computer keeps it, the garden
    // is left as it is. Nothing is removed or reported.
    if (!synced) continue;

    // Same text on both sides: nothing to do, whatever the dates say. A tool that
    // pushes after the last edit makes the server newer without changing a word.
    if (note.text != null && match.text != null && note.text === match.text) {
      actions.push({ action: "current", path: note.rel, slug: slugOf(match), title: note.title });
      continue;
    }

    const onlineMs = Date.parse(match.updated_at);
    if (!Number.isFinite(onlineMs)) {
      actions.push(upload(note, slugOf(match), "update"));
    } else if (onlineMs > note.mtimeMs + TOLERANCE_MS) {
      actions.push({
        action: "conflict",
        path: note.rel,
        slug: slugOf(match),
        title: note.title,
        reason: "changed online after this file was last written",
      });
    } else if (note.mtimeMs > onlineMs + TOLERANCE_MS) {
      actions.push(upload(note, slugOf(match), "update"));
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
