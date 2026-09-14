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
};
