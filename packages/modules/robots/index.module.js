/**
 * Robots.txt core module
 *
 * Exposes the /robots.txt route via the Standard module system.
 */
export default {
  id: "stnd-robots",
  name: "Stnd :: Robots",
  routes: [
    {
      path: "/robots.txt",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves robots.txt based on site configuration.",
};
