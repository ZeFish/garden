/**
 * Content Route core module
 *
 * Injects the dynamic markdown content route so it can be opt-in
 * via the Standard module system.
 */
export default {
  id: "stnd-content",
  name: "Stnd :: Content Route",
  description:
    "Renders markdown content from the 'content' collection using generated permalinks.",
  routes: [
    {
      // Dynamic slug route for content collection pages
      path: "/[...slug]",
      entrypoint: "./route.astro",
    },
  ],
};
