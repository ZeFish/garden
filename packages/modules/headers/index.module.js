/**
 * Security Headers core module
 *
 * Exposes the /_headers route via the Standard module system.
 */
export default {
  id: "stnd-headers",
  name: "Headers Route",
  description: "Emits security headers (_headers) from site configuration.",
  routes: [
    {
      path: "/_headers",
      entrypoint: "./route.js",
    },
  ],
};
