/**
 * RSS/Atom Feed core module
 *
 * Exposes the /rss.xml route via the Standard module system.
 * Auto-generates a feed from content collections and site config.
 */
export default {
  id: "stnd-rss",
  name: "Stnd :: RSS",
  description:
    "Generates an RSS/Atom feed from site content and configuration.",
  routes: [
    {
      path: "/rss.xml",
      entrypoint: "./route.js",
    },
  ],
};
