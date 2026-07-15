/**
 * Pages — the garden's starter vertical slice.
 *
 * Generates a route for every Markdown file in ./content, using the
 * frontmatter `permalink` when present, and the file path otherwise.
 * Delete this folder and the feature disappears cleanly.
 */
export default {
  id: "pages",
  name: "Pages",
  description: "Static pages from Markdown files.",
  routes: [{ path: "/[...slug]", entrypoint: "./routes/[...slug].astro" }],
};
