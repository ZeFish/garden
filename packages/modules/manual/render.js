/**
 * Shared Markdown rendering and heading extraction helpers for Manual routes.
 */

import { Press, stripLiveExamples } from "@stnd/press";

/** Decode basic HTML character entities emitted by Markdown renderers. */
export function decodeHtmlEntities(str) {
  return String(str ?? "").replace(
    /&(lt|gt|quot|#39|amp|#160|#xA0|nbsp);/gi,
    (_, e) =>
      ({
        lt: "<",
        gt: ">",
        quot: '"',
        "#39": "'",
        amp: "&",
        "#160": "\u00A0",
        "#xa0": "\u00A0",
        nbsp: "\u00A0",
      })[e.toLowerCase()],
  );
}

/**
 * Extract table-of-contents headings from rendered Press HTML, ignoring any
 * headings inside `.stnd-doc-live` example stages.
 *
 * @param {string} html
 * @param {{ depths?: number[] }} [options]
 * @returns {Array<{ depth: number, text: string, slug: string }>}
 */
export function extractHeadings(html, { depths = [2, 3] } = {}) {
  const allowed = new Set(depths);
  const headings = [];
  const tocHtml = stripLiveExamples(String(html || ""));
  const headingRegex = /<h([1-6])\s[^>]*id="([^"]*)"[^>]*>(.*?)<\/h\1>/gi;
  let match;
  while ((match = headingRegex.exec(tocHtml)) !== null) {
    const depth = parseInt(match[1], 10);
    if (!allowed.has(depth)) continue;
    const text = decodeHtmlEntities(match[3].replace(/<[^>]+>/g, "")).trim();
    headings.push({ depth, text, slug: match[2] });
  }
  return headings;
}

/** Strip a leading `<h1>...</h1>` when the layout renders the page title itself. */
export function stripLeadingH1(html) {
  return String(html || "").replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>\s*/i, "");
}

/**
 * Parse a manual page (raw markdown or existing Press instance) and extract
 * its title, description, frontmatter, HTML, and TOC headings in one call.
 *
 * @param {string | Press} rawOrPress
 * @param {{ headingDepths?: number[], stripH1?: boolean }} [options]
 */
export async function renderManualPage(
  rawOrPress,
  { headingDepths = [2, 3], stripH1 = false } = {},
) {
  const press = typeof rawOrPress === "string" ? new Press(rawOrPress) : rawOrPress;
  await press.parse();
  const headings = extractHeadings(press.html, { depths: headingDepths });
  const html = stripH1 ? stripLeadingH1(press.html) : press.html;
  const frontmatter = press.frontmatter || {};
  return {
    press,
    html,
    rawHtml: press.html,
    title: frontmatter.title || press.title,
    description: frontmatter.description || frontmatter.summary || "",
    frontmatter,
    headings,
  };
}
