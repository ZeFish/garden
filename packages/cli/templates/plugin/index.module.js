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
  // role: "feature", // "feature" (default vertical slice) or "foundation" (single app spine)
  // status: "disabled", // uncomment to skip loading this module

  // 2. Hooks — a .js/.ts entry is a logic hook (Astro lifecycle or app
  //    events, run via runHook/runPipeline); an .astro/.svelte/.md entry
  //    is a UI zone (rendered via <Hook zone="..." />). See the manual's
  //    Hooks & Extension Points page for the full rules and native hooks.
  //
  //    Consume a UI zone anywhere:
  //      import Hook from "@stnd/core/Hook";
  //      <Hook zone="stnd:base" />
  hooks: {
    // "stnd:base": "./components/Banner.astro",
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
