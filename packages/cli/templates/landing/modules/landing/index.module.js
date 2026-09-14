/**
 * Landing — showcase vertical slice.
 *
 * Exposes the root route "/" rendering the landing page.
 * Delete this folder and the feature disappears cleanly.
 */
export default {
  id: "landing",
  name: "Landing",
  description: "High-impact landing page with Swiss grid and typography.",
  routes: [{ path: "/", entrypoint: "./routes/index.astro" }],
};
