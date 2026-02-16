/**
 * Maintenance Mode core module
 *
 * Displays a maintenance page and restricts access to the site.
 * Disabled by default — load explicitly via moduleLoad when needed.
 */
export default {
  id: "stnd-maintenance",
  name: "Stnd :: Mode Maintenance",
  description: "Affiche une page de construction et restreint l'accès au site.",
  routes: [
    {
      path: "/maintenance",
      entrypoint: "./routes/index.astro",
    },
  ],
  middleware: ["./middleware.js"],
};
