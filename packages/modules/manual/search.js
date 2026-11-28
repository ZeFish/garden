/**
 * Static search index helpers for Manual pages — strips markdown down to plain
 * searchable text and builds a JSON-serializable index for client launchers.
 */

/** Strip common markdown syntax down to plain, searchable text. */
export function toPlainText(markdown) {
  return String(markdown ?? "")
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[\w-]*\n?|```/g, ""))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~`]/g, "")
    .replace(/^>\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Build a searchable index of listed manual pages.
 *
 * @param {Array} pages
 * @param {{ basePath?: string, trailingSlash?: boolean, maxLength?: number }} [options]
 */
export function buildSearchIndex(
  pages,
  { basePath = "/manual", trailingSlash = false, maxLength = 4000 } = {},
) {
  const base = String(basePath || "").replace(/\/+$/, "");
  const suffix = trailingSlash ? "/" : "";

  return pages
    .filter((p) => p.listed !== false)
    .map((page) => ({
      slug: page.slug,
      title: page.title,
      description: page.frontmatter?.description || page.frontmatter?.summary || "",
      url: `${base}/${page.slug}${suffix}`,
      text: toPlainText(page.body || "").slice(0, maxLength),
    }));
}

/** Return an HTTP JSON Response containing `buildSearchIndex(pages, options)`. */
export function createSearchIndexResponse(pages, options) {
  return new Response(JSON.stringify(buildSearchIndex(pages, options)), {
    headers: { "Content-Type": "application/json" },
  });
}
