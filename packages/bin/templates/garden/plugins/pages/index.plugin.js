/**
 * 📄 PAGES PLUGIN (11ty Style)
 * -----------------------------------------------------------------------------
 * Automatically generates routes from markdown files in src/content/pages.
 * Supports frontmatter "permalink" to override the URL.
 */
export default {
  id: "pages",
  name: "Pages",
  description: "Static page generator from markdown files.",
  routes: [
    {
      path: "/[...slug]",
      entrypoint: "[...slug].astro",
    },
  ],
};
