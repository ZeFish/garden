/**
 * Web Manifest core plugin
 *
 * Exposes the /site.webmanifest route via the Standard plugin system.
 */
export default {
  id: "manifest-route",
  name: "Manifest Route",
  routes: [
    {
      path: "/site.webmanifest",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves the web app manifest from site configuration.",
};
