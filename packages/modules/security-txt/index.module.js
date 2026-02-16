/**
 * security.txt core module
 *
 * Serves /.well-known/security.txt per RFC 9116.
 * Configurable via standard({ security: { securityTxt: { ... } } }).
 */
export default {
  id: "stnd-security-txt",
  name: "Stnd :: security.txt",
  description: "Serves /.well-known/security.txt per RFC 9116.",
  routes: [
    {
      path: "/.well-known/security.txt",
      entrypoint: "./route.js",
    },
  ],
};
