/**
 * Blog — personal publishing vertical slice.
 *
 * Exposes:
 * - "/" for the chronological post list
 * - "/posts/[...slug]" for reading individual posts
 *
 * Delete this folder and the blog feature disappears cleanly.
 */
export default {
  id: "blog",
  name: "Blog",
  description: "Personal blog with book typography, reading time, and tags.",
  routes: [
    { path: "/", entrypoint: "./routes/index.astro" },
    { path: "/posts/[...slug]", entrypoint: "./routes/[...slug].astro" },
  ],
  // Its posts for AI agents: links in /llms.txt, readable over /api/mcp.
  hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] },
};
