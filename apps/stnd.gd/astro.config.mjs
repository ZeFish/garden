import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import sitemap from "@astrojs/sitemap";
import standard from "@stnd/astro";
import svelte, { vitePreprocess } from "@astrojs/svelte";
import icon from "astro-icon";

// https://astro.build/config
export default defineConfig({
  site: "https://standard.garden",
  output: "server",
  devToolbar: { enabled: false },
  adapter: cloudflare({
    imageService: "compile",
    platformProxy: {
      enabled: process.env.NODE_ENV !== "production",
      persist: true,
      configPath:
        process.env.TEST_MODE === "true"
          ? "./src/workers/wrangler.test.toml"
          : undefined,
    },
  }),
  integrations: [
    standard({
      // Standard integration options (defaults noted)
      logLevel: "DEBUG",
      pluginFolder: "plugins",
      pluginLoad: [
        "@stnd/plugins/design",
        "@stnd/plugins/robots",
        "@stnd/plugins/headers",
        "@stnd/plugins/manifest",
        "@stnd/fonts/kalice",
        "@stnd/fonts/cargo-diatype",
        "@stnd/fonts/inter",
        "@stnd/fonts/instrument-sans",
        "@stnd/fonts/ibm-plex-mono",
        "../../packages/themes/theme-humanist/theme-humanist.plugin.js",
        "../../packages/themes/theme-technical/theme-technical.plugin.js",
        "../../packages/themes/theme-gallery/theme-gallery.plugin.js",
        "../../packages/themes/theme-editorial/theme-editorial.plugin.js",
        "../../packages/themes/theme-international/theme-international.plugin.js",
        "../../packages/themes/theme-academic/theme-academic.plugin.js",
      ],
    }),
    sitemap({
      filter: (page) => !page.includes("/_") && !page.includes("/api/"),
    }),
    svelte({ preprocess: vitePreprocess() }),
    icon(),
  ],
  vite: {
    optimizeDeps: {
      exclude: ["linkedom", "markdown-it", "prismjs", "dompurify", "yaml"],
    },
    server: {
      watch: {
        // Debounce: Wait 250ms after file change events to bundle them
        // This helps "slow down" the rapid-fire reloads from autosaves/formatting
        awaitWriteFinish: {
          stabilityThreshold: 500,
          pollInterval: 500,
        },
      },
    },
  },
});
