// Is this note the same as its online copy? Dates are not enough: a tool that
// pushes after the last edit makes the server newer without changing a word, and
// two tools write different link lines. So content is compared, after removing
// what is not the author's text. Pure: no Node, no I/O.

import { protectPassword } from "./frontmatter.js";
import { hostedHash, mapFrontmatterFiles, replaceAttachments } from "./images.js";

/** Wikilink embeds (![[…]]), and Markdown images that point at a local file. */
const LOCAL_IMAGE = /!\[\[[^\]]+\]\]|!\[[^\]]*\]\((?!https?:|data:)[^)\s]+[^)]*\)/;

/** True when the text embeds an image the garden does not host yet. */
export function hasLocalImages(content) {
  return LOCAL_IMAGE.test(String(content));
}

/**
 * The author's text, for comparing a local file with its online copy.
 * Drops the lines the tools write (garden-url, garden-short) and the modified
 * date (it says WHEN, not WHAT; it is compared on its own), reduces every
 * image reference to a marker (a hosted image has a different address than the
 * file it came from), and ignores line endings and trailing spaces.
 */
export function comparableText(content, { localKey, loose, slug } = {}) {
  // A file is its content: a hosted one carries its SHA-256 in its address; a
  // local one is keyed by the caller (its hash), so swapping a picture is a change.
  const keyOf = (ref) => (loose ? "" : (hostedHash(ref.target) ?? localKey?.(ref) ?? ""));
  // A password is compared as the garden stores it: never the word itself.
  const framed = mapFrontmatterFiles(protectPassword(content), (f) => `![](${keyOf({ target: f.target, raw: f.value })})`);
  return replaceAttachments(framed, (ref) => `![](${keyOf(ref)})`)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !/^(garden-url|garden-short|modified):/.test(line))
    // A permalink that only repeats the address the garden holds says nothing
    // new: a tool writes it into a file, the garden's own copy may not have it.
    .filter((line) => slug == null || !isOwnAddress(line, slug))
    .join("\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
}

/** `permalink: <this note's own address>` (quotes and outer slashes ignored). */
function isOwnAddress(line, slug) {
  const m = line.match(/^permalink:\s*(.*?)\s*$/);
  if (!m) return false;
  const value = m[1].replace(/^["']|["']$/g, "").replace(/^\/+|\/+$/g, "");
  return value === (slug === "~root" ? "" : slug);
}

/**
 * A note date as milliseconds: "YYYY-MM-DD HH:mm" (local time, the notes' own
 * format), "YYYY-MM-DD", or an ISO string. null when it is not a date.
 */
export function parseNoteDate(value) {
  if (value === undefined || value === null || value === "") return null;
  const s = String(value).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (m) {
    const t = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    return Number.isFinite(t) ? t : null;
  }
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : null;
}
