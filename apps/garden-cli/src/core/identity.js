// Which online note a local file is, and which file an online note becomes.
// Pure: no Node, no I/O.
import { slugify } from "@stnd/utils";

/** A note's slug: permalink first ("/" is the home note, ~root), else the file name. */
export function resolveNoteSlug(filePath, fm) {
  const permalink = fm.permalink;
  if (permalink === "/") return "~root";
  if (typeof permalink === "string" && permalink.trim()) {
    return permalink.trim().replace(/^\/+|\/+$/g, "");
  }
  const stem = String(filePath).split(/[\\/]/).pop().replace(/\.md$/i, "");
  return slugify(stem);
}

/** The file a note is written to: the home note is index.md, nested slugs are flattened. */
export function fileNameForSlug(slug) {
  return slug === "~root" ? "index.md" : `${slug.replace(/\//g, "-")}.md`;
}
