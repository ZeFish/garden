/**
 * What a note's text refers to, and how to tell the bucket's objects apart.
 *
 * `extractKeys` is the same rule as `extractAssetKeys` in the app
 * (modules/core/models/noteAssets.ts): a test keeps the two in step.
 */

/** `/cdn/<key>` in text or frontmatter. */
const CDN_URL = /\/cdn\/([^\s"'<>?#)\]\\]+)/g;
/** `/cdn/_s/<exp>.<sig>/<key>` names the same file as `/cdn/<key>`. */
const SIGNED = /\/cdn\/_s\/\d+\.[A-Za-z0-9_-]+\//g;

export function extractKeys(text) {
  const out = new Set();
  const t = String(text || "").replace(SIGNED, "/cdn/");
  for (const m of t.matchAll(CDN_URL)) {
    let key = m[1];
    try {
      key = decodeURIComponent(key);
    } catch {
      /* a stray %: the raw form is the key */
    }
    if (key.includes("/") && !key.startsWith("system/") && !key.startsWith("_")) out.add(key);
  }
  return out;
}

export const isSystemKey = (key) => key.startsWith("system/") || key.startsWith("_");
/** A note's own markdown copy (`<nano>.md`, or `<folder>/<nano>.md` for the oldest ones). */
export const isNoteCopy = (key) => key.endsWith(".md");
/** Everything else outside the system folder is a file somebody uploaded. */
export const isUpload = (key) => !isSystemKey(key) && !isNoteCopy(key) && key.includes("/");
export const ownerOf = (key) => key.split("/")[0];

export const chunk = (items, size) => {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/** `?, ?, ?` for n bound values (D1 allows at most 100 per statement). */
export const placeholders = (n) => Array.from({ length: n }, () => "?").join(", ");

/** Every object in the bucket (1,000 per page). */
export async function listBucket(bucket) {
  const objects = [];
  let cursor;
  do {
    const page = await bucket.list({ cursor, limit: 1000 });
    for (const o of page.objects || []) {
      objects.push({ key: o.key, size: o.size || 0, uploaded: o.uploaded ? new Date(o.uploaded).getTime() : 0 });
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return objects;
}

/**
 * Read every note once and keep only what the checks need: which notes exist,
 * which files each refers to, which have a markdown copy, which are protected.
 * Pages of 100 so a long note never makes the response heavy.
 */
export async function scanNotes(db) {
  const noteIds = new Set();
  const contentKeys = new Set();
  const refsByNote = new Map();
  const referenced = new Set();
  const protectedNotes = [];
  let after = "";
  let count = 0;
  for (;;) {
    const { results } = await db
      .prepare(
        `SELECT nano_id, owner_id, content_r2_key, visibility, composted, frontmatter, content
         FROM notes WHERE nano_id > ? ORDER BY nano_id LIMIT 100`,
      )
      .bind(after)
      .all();
    const rows = results || [];
    for (const n of rows) {
      count += 1;
      noteIds.add(n.nano_id);
      if (n.content_r2_key) contentKeys.add(n.content_r2_key);
      const keys = extractKeys(`${n.content || ""}\n${n.frontmatter || ""}`);
      refsByNote.set(n.nano_id, keys);
      for (const k of keys) referenced.add(k);
      if (String(n.frontmatter || "").includes('"password"')) {
        const line = String(n.content || "").match(/^password[ \t]*:[ \t]*["']?([^"'\r\n#]*?)["']?[ \t]*$/m);
        protectedNotes.push({
          nano_id: n.nano_id,
          owner_id: n.owner_id,
          visibility: n.visibility,
          // the word itself still stored in the text (not the sentinel)
          plaintext: !!line && line[1].trim() !== "" && line[1].trim() !== "__protected__",
        });
      }
    }
    if (rows.length < 100) break;
    after = rows[rows.length - 1].nano_id;
  }
  return { count, noteIds, contentKeys, refsByNote, referenced, protectedNotes };
}
