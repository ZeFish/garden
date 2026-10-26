/** Helpers shared by the built-in pattern handlers. */

/**
 * Split content on delimiter (for columns/cards)
 *
 * @param {string} content - Content to split
 * @param {string} delimiter - Split delimiter
 * @returns {string[]} - Array of content chunks
 */
export function splitContent(content, delimiter = "---") {
  return String(content || "")
    .split(new RegExp(`\\n${delimiter}\\n`))
    .map((s) => s.trim())
    .filter(Boolean);
}
