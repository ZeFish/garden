/**
 * Security Headers core folio
 *
 * Exposes the /_headers route via the Standard folio system.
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
