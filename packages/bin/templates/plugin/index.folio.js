/**
 * 📖 STANDARD FOLIO MANIFEST
 * -----------------------------------------------------------------------------
 * This file defines a "Vertical Slice" (Folio) of your application.
 *
 * A folio is a self-contained section of your publication — routes, styles,
 * components, middleware, and actions in one folder. The name comes from
 * typography: a folio is a gathering of pages that form a unit of the whole.
 * -----------------------------------------------------------------------------
 */

export default {
  // ---------------------------------------------------------------------------
  // 1. IDENTITY
  // ---------------------------------------------------------------------------
  id: "{{id}}",
  name: "{{name}}",
  description: "Briefly explain what this folio adds to the application.",
  version: "1.0.0",
  status: "active", // 'active' or 'disabled'

  // ---------------------------------------------------------------------------
  // 2. UNIFIED HOOKS (The Brain & The Body)
  // Standard automatically routes hooks based on their file extension:
  // - .js, .ts             -> LOGIC  (Executed via runHook)
  // - .astro, .svelte, etc -> UI     (Rendered via <Hook />)
  // ---------------------------------------------------------------------------
  hooks: {
    /**
     * 2.1 UI HOOKS (Interfaces / Plugs)
     * These components are injected into designated zones in the layout.
     *
     * CONSUMPTION (in any Layout/Component):
     * import Hook from "@stnd/folio/Hook.astro";
     * <Hook id="header:top" props={{ theme: "dark" }} />
     */
    "header:top": [
      // "./components/Banner.astro"
    ],
    "footer:bottom": [
      // "./components/CopyrightExtra.astro",
      // "./scripts/analytics-pixel.astro" // Logic-only component
    ],

    /**
     * 2.2 LIFECYCLE HOOKS (System Logic)
     * Proxied Astro hooks or application events.
     */
    "astro:config:setup": "./hooks/setup.js",
    "astro:server:start": "./hooks/on-start.js",

    /**
     * 2.3 CUSTOM APP HOOKS (Inter-folio communication)
     */
    "app:init": "./hooks/init.ts",
  },

  // ---------------------------------------------------------------------------
  // 3. ASSETS & HEAD
  // ---------------------------------------------------------------------------
  styles: [
    // "./styles/main.css",
    "@stnd/styles",
  ],
  scripts: [
    // "./scripts/client-bundle.js" // Injected on every page client-side
  ],
  head: [
    // "./scripts/head-static.js", // External script tag
    // { inline: "console.log('Hello standard!')" } // Inline tag
  ],

  // ---------------------------------------------------------------------------
  // 4. ROUTING & MIDDLEWARE
  // ---------------------------------------------------------------------------
  routes: [
    // { path: "/my-feature", entrypoint: "./routes/index.astro" }
  ],
  middleware: [
    // { entrypoint: "./middleware.js", order: 0 }
  ],

  // ---------------------------------------------------------------------------
  // 5. CONTENT & INTEGRATIONS
  // ---------------------------------------------------------------------------
  // content: "./content.ts",
  integrations: [
    // import("@astrojs/sitemap").then(m => m.default())
  ],
};
