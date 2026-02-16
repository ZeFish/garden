/**
 * Web Manifest core module
 *
 * Exposes the /site.webmanifest route via the Standard module system.
 */
export default {
  id: "stnd-manifest",
  name: "Stnd :: Manifest",
  routes: [
    {
      path: "/site.webmanifest",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves the web app manifest from site configuration.",
};
