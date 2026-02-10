/**
 * Web Manifest core folio
 *
 * Exposes the /site.webmanifest route via the Standard folio system.
 */
export default {
  id: "stnd-manifest",
  name: "Manifest Route",
  routes: [
    {
      path: "/site.webmanifest",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves the web app manifest from site configuration.",
};
