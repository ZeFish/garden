/**
 * Pure data helpers for the blog vertical slice.
 * Keeps business logic strictly out of .astro route files.
 */

/**
 * Calculates estimated reading time in minutes (assumes 200 words per minute).
 */
export function calculateReadingTime(text = "") {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Transforms an Astro import.meta.glob map of markdown posts into a sorted array.
 */
export function getAllPosts(rawGlob) {
  return Object.entries(rawGlob)
    .map(([filepath, post]) => {
      const frontmatter = post.frontmatter || {};
      const body = typeof post.rawContent === "function" ? post.rawContent() : "";

      const filename = filepath.split("/").pop().replace(/\.md$/, "");
      const slug = frontmatter.slug || filename;
      const readingTime = calculateReadingTime(body);

      return {
        slug,
        title: frontmatter.title || "Untitled",
        date: frontmatter.date || "1970-01-01",
        description: frontmatter.description || "",
        tags: Array.isArray(frontmatter.tags) ? frontmatter.tags : [],
        readingTime,
        body,
        Content: post.Content,
      };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}
