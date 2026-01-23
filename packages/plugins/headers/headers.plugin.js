/**
 * Security Headers core plugin
 *
 * Exposes the /_headers route via the Standard plugin system.
 */
export default {
  id: "headers-route",
  name: "Headers Route",
  description: "Emits security headers (_headers) from site configuration.",
  routes: [
    {
      path: "/_headers",
      entrypoint: "./route.js",
    },
  ],
};
