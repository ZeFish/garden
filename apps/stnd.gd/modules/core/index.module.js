/**
 * 🦴 The Spine — Foundation Folio
 *
 * The spine is the binding of the book. It holds together:
 *   - Domain models (Root, User, Author, Note, Garden)
 *   - Core layouts (Base, Forest, Header, Footer)
 *   - Shared components (Logo, stones)
 *   - Client-side boot and URL utilities
 *
 * Every other folio depends on the spine. The spine depends on nothing
 * except @stnd/* packages. This is the architectural backbone —
 * remove it and the whole publication falls apart.
 *
 * Merges the former "core" and "models" foundation folios into one
 * cohesive unit, because the binding and the pages it holds are
 * inseparable.
 */
export default {
  id: "core",
  name: "Core",
  description:
    "Foundation folio — domain models, core layouts, client boot. The binding that holds all folios together.",
  dependencies: [
    "@stnd/modules/confetti",
    "@stnd/fonts/kalice",
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/instrument-sans",
    "@stnd/modules/themes",
  ],
  scripts: ["./client/boot.js"],

  aliases: {
    "@core": ".",
  },
  styles: ["./styles.scss"],

  middleware: [{ entrypoint: "./models/middleware.ts", order: -100 }],
  actions: "./models/actions.ts",
  hooks: {
    "stnd:client": ["@stnd/ui/DialogManager.svelte"],
  },
  routes: [
    { path: "/@[username]", entrypoint: "routes/@[username].astro" },
    { path: "/", entrypoint: "routes/index.astro" },
    { path: "/mycelium", entrypoint: "routes/mycelium.astro" },
    { path: "/pricing", entrypoint: "routes/pricing.astro" },
    { path: "/daily", entrypoint: "routes/daily.astro" },
    { path: "/random", entrypoint: "routes/random.astro" },
    { path: "/404", entrypoint: "routes/404.astro" },
    {
      path: "/dynamic-theme.css",
      entrypoint: "routes/dynamic-theme.css.ts",
    },
    { path: "/favicon.ico", entrypoint: "routes/favicon.ico.js" },
    { path: "/[...slug]", entrypoint: "routes/[...slug].astro" },
  ],
  config: {
    press: {
      cfImage: {
        widths: [640, 960, 1280, 1920],
        quality: 85,
        format: "auto",
        sharpen: 0.5,
      },
    },
    title: "Standard :: Garden",
    description: "Prose for thoughts.",
    account: {
      baseURL: {
        dev: "http://localhost:8089",
        preview: "https://preview.standard.garden",
        production: "https://standard.garden",
      },
      trustedOrigins: {
        dev: [
          "http://localhost:8089",
        ],
        preview: [
          "https://preview.standard.garden"
        ],
        production: [
          "https://standard.garden",
        ],
      },
    },

  },
};
