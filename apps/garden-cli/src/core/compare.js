// Is this note the same as its online copy? Dates are not enough: a tool that
// pushes after the last edit makes the server newer without changing a word, and
// two tools write different link lines. So content is compared, after removing
// what is not the author's text. Pure: no Node, no I/O.

/** Wikilink embeds (![[…]]), and Markdown images that point at a local file. */
const LOCAL_IMAGE = /!\[\[[^\]]+\]\]|!\[[^\]]*\]\((?!https?:|data:)[^)\s]+[^)]*\)/;

/** True when the text embeds an image the garden does not host yet. */
export function hasLocalImages(content) {
  return LOCAL_IMAGE.test(String(content));
}

/**
 * The author's text, for comparing a local file with its online copy.
 * Drops the link lines the tools write (garden-url, garden-short), reduces every
 * image reference to a marker (a hosted image has a different address than the
 * file it came from), and ignores line endings and trailing spaces.
 */
export function comparableText(content) {
  return String(content)
    .replace(/\r\n/g, "\n")
    .split("\n")
    .filter((line) => !/^(garden-url|garden-short):/.test(line))
    .join("\n")
    .replace(/!\[\[[^\]]+\]\]/g, "![]")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "![]")
    .replace(/[ \t]+$/gm, "")
    .trim();
}
