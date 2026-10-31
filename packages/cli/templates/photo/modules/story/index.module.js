/**
 * Story — editorial visual storytelling vertical slice.
 *
 * Provides full-bleed photo essays, responsive CSS multi-column galleries,
 * and EXIF metadata presentation without client JavaScript bloat.
 */
export default {
  id: "story",
  name: "Photo Essay & Story",
  description: "Editorial photography essays with responsive masonry galleries and EXIF metadata.",
  routes: [
    { path: "/", entrypoint: "./routes/index.astro" },
    { path: "/stories/[...slug]", entrypoint: "./routes/[...slug].astro" },
  ],
};
