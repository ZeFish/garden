/**
 * Robots.txt core plugin
 *
 * Exposes the /robots.txt route via the Standard plugin system.
 */
export default {
  id: "robots-route",
  name: "Robots Route",
  routes: [
    {
      path: "/robots.txt",
      entrypoint: "./route.js",
    },
  ],
  description: "Serves robots.txt based on site configuration.",
};
