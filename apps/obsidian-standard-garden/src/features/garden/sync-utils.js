"use strict";

// Slugifie un nom de fichier pour l'URL publique.
// Les accents sont translittérés AVANT le filtrage : sans cette étape,
// `[^a-z0-9]` traitait chaque caractère accentué comme un séparateur et
// « Épistémologie sociale » devenait « pist-mologie-sociale ».
function slugify(name) {
  return String(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[æ]/gi, "ae")
    .replace(/[œ]/gi, "oe")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ─── Slug resolution — ONE rule ─────────────────────────────────────────────
// Mirrors the server's Note.resolveFrontmatterSlug, so the plugin and the garden
// never disagree about where a note lives. This logic used to be pasted at ten
// call sites, and the copies drifted (one slugified the file name while the
// others honoured `permalink`).
//   - `permalink` wins over `slug`; surrounding slashes are dropped.
//   - A blank value (`permalink: ""`, an unfilled template) is "no permalink".
//     It is NEVER the root note: that would overwrite the author's home page.
//   - Only a value made of slashes (`/`) is the root note: "".
// Returns undefined when the front matter names no address.
function frontmatterSlug(fm) {
  for (const v of [fm?.permalink, fm?.slug]) {
    if (v == null) continue;
    const raw = String(v).trim();
    if (raw === "") continue;
    return raw.replace(/^\/+|\/+$/g, "");
  }
  return undefined;
}

// The address a note publishes to: front matter, else the file name.
// `wire: true` spells the root note "~root", the only way to put an empty slug
// in a URL path.
function resolveNoteSlug(fm, basename, { wire = false } = {}) {
  const fmSlug = frontmatterSlug(fm);
  const slug = fmSlug !== undefined ? fmSlug : slugify(basename);
  return wire && slug === "" ? "~root" : slug;
}

// A permalink can hold slashes ("5-reference/overview"). Encoded as one piece the
// slash becomes %2F and the server does not find the note: encode each part.
function slugPath(slug) {
  return String(slug).split("/").map(encodeURIComponent).join("/");
}

// ─── Local Note Index ─────────────────────────────────────────────────────────
// Multi-tier index to robustly reconcile local vault notes with remote garden notes.
// Prevents duplicate note creation across renames, title changes, and subfolders.
class LocalNoteIndex {
  constructor(app, files, pendingMoves = {}, getFrontmatter = null) {
    this.app = app;
    this.files = files;
    this.byNanoId = new Map();
    this.bySlug = new Map();
    this.byTitleSlug = new Map();
    this.byBasenameSlug = new Map();
    this.byGardenUrl = new Map();

    const resolveFrontmatter =
      getFrontmatter || require("../../utils/frontmatter").getNoteFrontmatter;

    for (const file of files) {
      const fm = resolveFrontmatter(app, file);

      // 0. A renamed note still online at its old address: that address is
      // this file's, not a new note to download.
      const movedFrom = pendingMoves[file.path];
      if (movedFrom && !this.bySlug.has(movedFrom)) this.bySlug.set(movedFrom, file);

      // 1. nano_id from garden-short: e.g. "https://stnd.gd/abc123" -> "abc123"
      if (fm["garden-short"]) {
        const match = String(fm["garden-short"]).match(/stnd\.gd\/([a-zA-Z0-9_-]+)/);
        if (match) {
          this.byNanoId.set(match[1], file);
        }
      }

      // 2. Explicit permalink or slug
      const fmSlug = frontmatterSlug(fm);
      if (fmSlug !== undefined) {
        this.bySlug.set(fmSlug === "" ? "~root" : fmSlug, file);
      }

      // 3. Title slug
      if (fm.title) {
        const titleSlug = slugify(fm.title);
        if (titleSlug) {
          this.byTitleSlug.set(titleSlug, file);
        }
      }

      // 4. Basename slug
      const baseSlug = slugify(file.basename);
      if (baseSlug) {
        this.byBasenameSlug.set(baseSlug, file);
      }

      // 5. garden-url
      if (fm["garden-url"]) {
        const cleanUrl = String(fm["garden-url"]).toLowerCase().trim().replace(/\/$/, "");
        this.byGardenUrl.set(cleanUrl, file);
      }
    }
  }

  // Multi-tier search to find the matching local file for a remote note
  findMatchForRemote(remoteNote) {
    if (!remoteNote) return null;

    // Tier 1: Match by nano_id (immutable unique ID)
    if (remoteNote.nano_id && this.byNanoId.has(remoteNote.nano_id)) {
      return this.byNanoId.get(remoteNote.nano_id);
    }

    // Tier 2: Match by explicit permalink / slug
    if (remoteNote.slug && this.bySlug.has(remoteNote.slug)) {
      return this.bySlug.get(remoteNote.slug);
    }

    // Tier 3: Match by title slug
    if (remoteNote.slug && this.byTitleSlug.has(remoteNote.slug)) {
      return this.byTitleSlug.get(remoteNote.slug);
    }

    // Tier 4: Match by file basename slug
    if (remoteNote.slug && this.byBasenameSlug.has(remoteNote.slug)) {
      return this.byBasenameSlug.get(remoteNote.slug);
    }

    // Tier 5: Match remote title against local permalinks / titles / basenames
    if (remoteNote.title) {
      const remoteTitleSlug = slugify(remoteNote.title);
      if (remoteTitleSlug) {
        if (this.bySlug.has(remoteTitleSlug)) return this.bySlug.get(remoteTitleSlug);
        if (this.byTitleSlug.has(remoteTitleSlug)) return this.byTitleSlug.get(remoteTitleSlug);
        if (this.byBasenameSlug.has(remoteTitleSlug)) return this.byBasenameSlug.get(remoteTitleSlug);
      }
    }

    return null;
  }
}

// Two-way sync is an opt-in. Anything that is not exactly the string "2way"
// (missing, corrupt, an older value) is one-way: the vault wins and online edits
// never touch a file. Branches used to test `=== "1way"` for the safe side, so a
// missing value fell into the two-way code (pull, local delete).
function isTwoWay(settings) {
  return settings?.syncDirection === "2way";
}

module.exports = {
  slugify,
  frontmatterSlug,
  resolveNoteSlug,
  slugPath,
  LocalNoteIndex,
  isTwoWay,
};
