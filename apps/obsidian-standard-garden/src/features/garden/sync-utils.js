"use strict";

const { isPublishIntent, isImageFile } = require("../../constants");

// ─── Change detection ────────────────────────────────────────────────────────
// The server hashes exactly what we PUT, but publishNote() then rewrites the
// local frontmatter (garden-url, garden-short, permalink, modified), so the raw
// local file can never equal the remote copy and every sync re-uploaded it.
// Compare a canonical form instead: plugin-managed keys removed, image syntax
// reduced to its name (local `![[a.png]]` vs CDN `![](https://…)`).
const SYNC_MANAGED_KEYS = new Set([
  "garden-url",
  "garden-short",
  "published",
  "url_public",
  "modified",
  // The service keeps a hash and stores `password: __protected__` in its copy:
  // the word itself is only ever in the author's vault, so the two never match.
  "password",
]);

// What the service writes in place of a password (see password-gate on the site).
const PASSWORD_SENTINEL = "__protected__";

// A note pulled from the garden carries `password: __protected__`. When the
// local copy has the real word, keep it: pulling must never erase the one place
// the password lives.
function restorePassword(localContent, remoteContent) {
  const FM = /^(\uFEFF?---\r?\n)([\s\S]*?)(\r?\n---)/;
  const KEY = /^password[ \t]*:[ \t]*(.*?)[ \t]*$/m;
  const l = String(localContent || "").match(FM);
  const r = String(remoteContent || "").match(FM);
  if (!l || !r) return remoteContent;
  const lp = l[2].match(KEY);
  const rp = r[2].match(KEY);
  if (!lp || !rp) return remoteContent;
  const bare = (v) => v.trim().replace(/^["']|["']$/g, "");
  if (bare(rp[1]) !== PASSWORD_SENTINEL) return remoteContent;
  if (!bare(lp[1]) || bare(lp[1]) === PASSWORD_SENTINEL) return remoteContent;
  const front = r[2].replace(rp[0], () => lp[0]);
  return remoteContent.replace(r[2], () => front);
}

function canonicalForSync(content, slug = null) {
  let s = String(content || "").replace(/\r\n/g, "\n");
  const fm = s.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (fm) {
    const out = [];
    let skipping = false;
    for (const line of fm[1].split("\n")) {
      const k = line.match(/^([A-Za-z0-9_-]+)\s*:(.*)$/);
      if (k) {
        // `permalink` is locked by publishNote() after the first push; it only
        // counts as a real edit when it differs from the slug already online.
        const value = k[2].trim().replace(/^["']|["']$/g, "").replace(/^\/+|\/+$/g, "");
        skipping =
          SYNC_MANAGED_KEYS.has(k[1]) ||
          (k[1] === "permalink" && slug != null && value === slug);
        if (skipping) continue;
      } else if (skipping && /^\s/.test(line)) {
        continue; // continuation of a skipped multi-line value
      } else {
        skipping = false;
      }
      out.push(line);
    }
    s = "---\n" + out.join("\n") + "\n---\n" + s.slice(fm[0].length);
  }
  s = s.replace(/!\[\[([^\]]+)\]\]/g, (m, p1) => {
    const [rawName, alt] = p1.split("|").map((x) => x.trim());
    const name = rawName.split("/").pop() || rawName;
    const base = name.includes(".") ? name.substring(0, name.lastIndexOf(".")) : name;
    const label = (alt || base).toLowerCase();
    if (name.includes(".") && !isImageFile(name)) {
      return `[ATTACHMENT:${label}]`;
    }
    return `[IMAGE:${label}]`;
  });
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (m, alt, url) => {
    const file = url.split("/").pop() || "";
    const base = file.substring(0, file.lastIndexOf(".")) || file;
    return `[IMAGE:${(alt.trim() || base).toLowerCase()}]`;
  });
  // Normalize attachment links (e.g. [[path/file.base|file.base]] vs [file.base](https://.../attachments/...?download=file.base))
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+\/attachments\/[^)]+)\)/g, (m, label) => {
    return `[ATTACHMENT:${label.trim().toLowerCase()}]`;
  });
  s = s.replace(/(?<!!)\[\[([^\]|]+\.[a-z0-9]{2,8})(?:\|([^\]]+))?\]\]/gi, (m, target, alias) => {
    const name = (alias || target.split("/").pop() || target).trim().toLowerCase();
    return `[ATTACHMENT:${name}]`;
  });
  return s.trim();
}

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

// A note that is online always carries `publish`, `created`, `modified` and
// `visibility`: the garden sorts and filters on them, and a note that gains them
// only after its first push never equals its online copy again. Dates use the
// vault's own "YYYY-MM-DD HH:mm". Returns true when something was added.
function vaultDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  const t = new Date(d);
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())} ${p(t.getHours())}:${p(t.getMinutes())}`;
}

function stampOnlineMeta(fm, { created, modified, visibility } = {}) {
  let changed = false;
  const set = (k, v) => {
    fm[k] = v;
    changed = true;
  };
  if (!isPublishIntent(fm)) set("publish", true);
  if (fm.created == null || fm.created === "") set("created", vaultDate(created ?? Date.now()));
  if (fm.modified == null || fm.modified === "") set("modified", vaultDate(modified ?? Date.now()));
  if (fm.visibility == null || fm.visibility === "") set("visibility", visibility || "public");
  return changed;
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
      const fmSlug = fm.permalink ?? fm.slug;
      if (fmSlug != null) {
        const cleanFmSlug = String(fmSlug).replace(/^\/+|\/+$/g, "");
        const s = cleanFmSlug === "" ? "~root" : cleanFmSlug;
        this.bySlug.set(s, file);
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

module.exports = {
  SYNC_MANAGED_KEYS,
  PASSWORD_SENTINEL,
  restorePassword,
  canonicalForSync,
  slugify,
  vaultDate,
  stampOnlineMeta,
  slugPath,
  LocalNoteIndex,
};
