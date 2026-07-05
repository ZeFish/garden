/**
 * Standard module manifest — a vertical slice of your garden.
 *
 * A module is a self-contained section of your app: routes, styles, components,
 * middleware, and logic in one folder. Remove the folder and the feature
 * disappears cleanly. Everything below is commented out so this module loads
 * with zero extra files — uncomment a section as you add its files.
 */
export default {
  // 1. Identity
  id: "{{id}}",
  name: "{{name}}",
  description: "Briefly explain what this module adds.",
  // status: "disabled", // uncomment to skip loading this module

  // 2. Hooks — Standard routes them by file extension:
  //    .js / .ts             -> logic (Astro lifecycle or app events)
  //    .astro / .svelte / .md -> UI    (rendered via <Hook id="..." />)
  //
  //    Consume a UI hook anywhere:
  //      import Hook from "@stnd/core/Hook";
  //      <Hook id="header:top" />
  hooks: {
    // "header:top": "./components/Banner.astro",
    // "astro:config:setup": "./hooks/setup.js",
  },

  // 3. Assets
  // styles: ["./styles/main.scss"],   // Gold Standard already loads @stnd/styles
  // scripts: ["./scripts/client.js"], // injected on every page, client-side

  // 4. Routing & middleware
  routes: [
    // { path: "/{{id}}", entrypoint: "./routes/index.astro" },
  ],
  // middleware: [{ entrypoint: "./middleware.js", order: 0 }],

  // 5. Integrations
  // integrations: [import("@astrojs/sitemap").then((m) => m.default())],
};
