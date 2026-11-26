"use strict";

function escapeRegex(string) {
  return String(string).replace(/[-\/\\^$*+?.()|[\]{}]/g, "\\$&");
}

/**
 * Masks the entire YAML frontmatter body with spaces of identical length.
 * The text length and character offsets remain 100% identical, but frontmatter
 * keys, tags, dates, and metadata values will never be matched or linked, while
 * the markdown body remains fully searchable.
 */
function getSearchableContent(content) {
  if (!content) return "";
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/);
  if (!match) return content;

  const fmStart = content.indexOf(match[1]);
  const fmBody = match[1];
  const fmEnd = fmStart + fmBody.length;

  // Mask all characters in frontmatter body with spaces (preserving line breaks)
  const maskedFmBody = fmBody.replace(/[^\r\n]/g, " ");

  return content.slice(0, fmStart) + maskedFmBody + content.slice(fmEnd);
}

module.exports = {
  escapeRegex,
  getSearchableContent,
};
