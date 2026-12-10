// The sync plan: local notes against the online index. Pure: no Node, no I/O.
import { publishState } from "./rules.js";
import { fileNameForSlug } from "./identity.js";

// File and server clocks differ by up to a second; closer than that is "the same".
export const TOLERANCE_MS = 1000;
// The notes' own `modified` has a one-minute precision.
export const MODIFIED_TOLERANCE_MS = 60 * 1000;

/**
 * Which copy is newer, when the text differs. The note's own `modified` date
 * decides; the file date against the server's is only a fallback for a note
 * that has no `modified`. "unknown" means the dates cannot tell: a conflict.
 */
export function newerSide(note, match) {
  const lm = note.modifiedMs;
  const om = match.modifiedMs;
  if (Number.isFinite(lm) && Number.isFinite(om)) {
    if (lm > om + MODIFIED_TOLERANCE_MS) return "local";
    if (om > lm + MODIFIED_TOLERANCE_MS) return "online";
    return "unknown";
  }
  const onlineMs = Date.parse(match.updated_at);
  if (!Number.isFinite(onlineMs)) return "local";
  if (note.mtimeMs > onlineMs + TOLERANCE_MS) return "local";
  if (onlineMs > note.mtimeMs + TOLERANCE_MS) return "online";
  return "unknown";
}

/**
 * Pure: turn local notes and the online index into a plan.
 *
 * `local` is [{ rel, fm, mtimeMs, slug, shortId, title }], `online` is the
 * server's index [{ nano_id, slug, title, updated_at }]. `deleted` is what the
 * author deleted online and the garden still keeps [{ nano_id, slug, deleted_at }]:
 * a note that is absent from the index for that reason was deleted, not never
 * published, and is never published back by a plan that cannot tell.
 */
export function planSync(local, online, { deleted = [] } = {}) {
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
  // An upload is blocked when the shell found a problem it cannot send past (an
  // image that cannot be found), never sent.
  const upload = (note, slug, action, reason) =>
    note.blocked
      ? { action: "blocked", path: note.rel, slug, title: note.title, reason: note.blocked }
      : { action, path: note.rel, slug, title: note.title, ...(reason ? { reason } : {}) };

  // A copy of a note keeps its `garden-short`: two files then claim one online
  // note. Sending either would overwrite the other's, so neither is touched.
  const matchOf = (note) => (note.shortId && byId.get(note.shortId)) || bySlug.get(note.slug) || null;
  const claims = new Map();
  for (const note of local) {
    if (!publishState(note.fm).synced) continue;
    const m = matchOf(note);
    if (m) claims.set(m, [...(claims.get(m) || []), note.rel]);
  }

  for (const note of local) {
    const match = matchOf(note);
    const { synced, missing } = publishState(note.fm);
    if (match && synced && claims.get(match).length > 1) {
      matchedOnline.add(match.nano_id || slugOf(match));
      actions.push({
        action: "conflict",
        path: note.rel,
        slug: slugOf(match),
        title: note.title,
        reason: `shares its online note with ${claims.get(match).filter((p) => p !== note.rel).join(", ")}`,
        duplicate: true,
      });
      continue;
    }

    if (!match) {
      if (!synced) continue;
      const gone = deleted.find((d) => (note.shortId && d.nano_id === note.shortId) || (d.slug || "~root") === note.slug);
      if (!gone) {
        actions.push(upload(note, note.slug, "create"));
        continue;
      }
      // Deleted online. A file written after that deletion is the author's newer
      // word and brings the note back; an older one is for the person to decide.
      const when = Date.parse(gone.deleted_at);
      const edited = Number.isFinite(note.modifiedMs) ? note.modifiedMs : note.mtimeMs;
      if (Number.isFinite(when) && edited > when + MODIFIED_TOLERANCE_MS) {
        actions.push(upload(note, note.slug, "create", "written again after it was deleted online: this brings it back"));
      } else {
        actions.push({
          action: "conflict",
          path: note.rel,
          slug: note.slug,
          title: note.title,
          reason: `deleted online on ${String(gone.deleted_at).slice(0, 10)} and not edited since: publish it again to bring it back, or remove the file`,
          deletedOnline: true,
        });
      }
      continue;
    }
    matchedOnline.add(match.nano_id || slugOf(match));

    // Not synced: the note lacks what it takes to be published (a `publish` of
    // true or a date, and a `visibility`), and it is online. It is unpublished:
    // the garden keeps what it deletes for 30 days, and this computer keeps the file.
    if (!synced) {
      // Only the note's own file may take it offline: one that carries its address
      // (`garden-short`, or `garden-url` once it was published), and that no
      // publishing note claims. A file that merely shares its slug (a template, an
      // archive copy, a stub) must never remove the live page.
      const owns = (note.shortId && match.nano_id === note.shortId) || Boolean(note.fm["garden-url"]);
      if (!owns || claims.has(match)) continue;
      actions.push({
        action: "unpublish",
        path: note.rel,
        slug: slugOf(match),
        title: note.title,
        reason: missing ? `has publish but no visibility: it is taken offline` : "is no longer marked to publish: it is taken offline",
      });
      continue;
    }

    // Same text on both sides: nothing to do, whatever the dates say. A tool that
    // pushes after the last edit makes the server newer without changing a word.
    if (note.text != null && match.text != null && note.text === match.text) {
      // Same words, but a file this note shows is not in the folder: the online
      // copy cannot be repaired from here. That is not
      // "current": it is the one thing the person has to act on.
      actions.push(
        note.blocked
          ? { action: "blocked", path: note.rel, slug: slugOf(match), title: note.title, reason: `${note.blocked}; there is nothing here to host, so the online copy stays as it is` }
          : { action: "current", path: note.rel, slug: slugOf(match), title: note.title },
      );
      continue;
    }

    // The words are the same and only the files differ: the online copy holds
    // embeds the garden does not host (an older push). This file, whose files
    // are found, is the better copy: sending it hosts them.
    if (note.looseText != null && match.looseText != null && note.looseText === match.looseText) {
      actions.push(upload(note, slugOf(match), "update", "hosts the images the online copy lacks"));
      continue;
    }

    const side = newerSide(note, match);
    if (side === "local") {
      actions.push(upload(note, slugOf(match), "update"));
    } else if (side === "online") {
      actions.push({ action: "pull", path: note.rel, slug: slugOf(match), title: note.title, reason: "the online copy is newer", ...(note.blocked ? { blockedReason: note.blocked } : {}) });
    } else {
      actions.push({
        action: "conflict",
        path: note.rel,
        slug: slugOf(match),
        title: note.title,
        reason: "the text differs and the dates cannot say which is newer",
        ...(note.blocked ? { blockedReason: note.blocked } : {}),
      });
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

/**
 * The front matter keys the garden owns (the index gives them as `frontmatter`)
 * whose local value differs. The CLI knows no key by name: the server decides
 * what they are and what they say, so a new one needs no change here. A note
 * that is online and publishing takes them as they are.
 * Pure: returns [{ path, fields }]; the shell writes them without touching `modified`.
 */
export function serverFields(local, online) {
  const slugOf = (n) => n.slug || "~root";
  const byId = new Map();
  const bySlug = new Map();
  for (const n of online) {
    if (n.nano_id) byId.set(n.nano_id, n);
    bySlug.set(slugOf(n), n);
  }
  const fixes = [];
  for (const note of local) {
    if (!publishState(note.fm).synced) continue;
    const match = (note.shortId && byId.get(note.shortId)) || bySlug.get(note.slug);
    if (!match?.frontmatter) continue;
    const fields = {};
    for (const [key, value] of Object.entries(match.frontmatter)) {
      if (note.fm[key] !== value) fields[key] = value;
    }
    if (Object.keys(fields).length) fixes.push({ path: note.rel, fields });
  }
  return fixes;
}

/**
 * What the policy makes of a plan. "merge" (the default) keeps it as it is:
 * both ways, the newer copy wins, a tie is a conflict. "local" makes this
 * folder win on content: a newer or tied online copy is replaced by this one,
 * and nothing is brought down. Both take offline a note that is no longer
 * publishable (the garden keeps it 30 days); no file is ever removed.
 */
export function withPolicy(actions, policy = "merge") {
  if (policy !== "local") return actions;
  return actions
    .filter((a) => a.action !== "download")
    .map((a) => {
      if ((a.action !== "pull" && a.action !== "conflict") || a.duplicate) return a;
      if (a.blockedReason) return { ...a, action: "blocked", reason: a.blockedReason };
      return { ...a, action: "update", reason: "this folder wins" };
    });
}
