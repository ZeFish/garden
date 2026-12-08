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
  // Its pages for AI agents: links in /llms.txt, readable over /api/mcp.
  hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] },
};
