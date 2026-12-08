/**
 * The garden's pages, read once from ./content: each with its URL slug (the
 * frontmatter `permalink`, or else the file path). Used by the route and by
 * agents.js, so the site and what AI agents see cannot drift.
 */
const pages = import.meta.glob("./content/**/*.md", { eager: true });

export function getPages() {
  return Object.entries(pages).map(([filepath, page]) => {
    const frontmatter = page.frontmatter || {};

    // Prefer an explicit permalink; otherwise derive the slug from the path.
    let slug = frontmatter.permalink;
    if (!slug) {
      const relativePath = filepath
        .replace(/^.*content\//, "")
        .replace(/\/index\.md$/, "")
        .replace(/\.md$/, "");
      slug = relativePath === "" || relativePath === "index" ? undefined : relativePath;
    }
    if (slug) slug = slug.replace(/^\/+|\/+$/g, "");

    return { slug, page };
  });
}
