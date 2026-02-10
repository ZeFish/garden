/**
 * Robots.txt core folio
 *
 * Exposes the /robots.txt route via the Standard folio system.
 */
export default {
  id: "stnd-robots",
  name: "Robots Route",
  routes: [
    {
      path: "/robots.txt",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves robots.txt based on site configuration.",
};
