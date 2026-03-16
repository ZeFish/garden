/**
 * Typography Utilities
 *
 * Shared helpers for typography post-processing plugins.
 * The key problem: post-processors must never transform text inside
 * <pre>, <code>, <script>, or <style> elements.
 *
 * @module typography-utils
 */

/**
 * Tags whose content must be preserved verbatim.
 * Regex matches opening tags (with optional attributes) and closing tags.
 */
const PROTECTED_OPEN =
  /<(pre|code|script|style|kbd|samp|var|math|svg)(\s[^>]*)?>(?!<\/\1>)/gi;
const PROTECTED_CLOSE = /<\/(pre|code|script|style|kbd|samp|var|math|svg)>/gi;

/**
 * Transform only the "safe" text segments of an HTML string.
 *
 * Splits the HTML into protected blocks (pre, code, script, style, etc.)
 * and unprotected segments. The `fn` callback is called only on
 * unprotected segments that contain actual text content.
 *
 * @param {string} html - Full HTML string
 * @param {(text: string) => string} fn - Transform function for safe text
 * @returns {string} - HTML with only safe segments transformed
 */
export function transformSafeText(html, fn) {
  // Strategy: walk through the HTML, tracking nesting depth of protected elements.
  // When depth > 0, pass content through unchanged.
  //
  // We use a single regex that matches any opening or closing protected tag,
  // plus any other HTML tag. Between matches is text content.

  const TAG_RE =
    /<(\/?)(?:pre|code|script|style|kbd|samp|var|math|svg)\b[^>]*>|<[^>]+>/gi;

  let depth = 0;
  let lastIndex = 0;
  let result = "";
  let match;

  while ((match = TAG_RE.exec(html)) !== null) {
    const before = html.slice(lastIndex, match.index);

    // Text before this tag
    if (before) {
      result += depth === 0 ? fn(before) : before;
    }

    const tag = match[0];
    const isClose = match[1] === "/";
    const isProtected =
      /^<\/?(pre|code|script|style|kbd|samp|var|math|svg)\b/i.test(tag);

    if (isProtected) {
      if (isClose) {
        depth = Math.max(0, depth - 1);
      } else {
        // Self-closing tags (e.g. <code />) don't increase depth
        if (!tag.endsWith("/>")) {
          depth++;
        }
      }
    }

    result += tag;
    lastIndex = TAG_RE.lastIndex;
  }

  // Remaining text after the last tag
  const remaining = html.slice(lastIndex);
  if (remaining) {
    result += depth === 0 ? fn(remaining) : remaining;
  }

  return result;
}
