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
        "../../packages/themes/theme-humanist/index.plugin.js",
        "../../packages/themes/theme-technical/index.plugin.js",
        "../../packages/themes/theme-gallery/index.plugin.js",
        "../../packages/themes/theme-editorial/index.plugin.js",
        "../../packages/themes/theme-international/index.plugin.js",
        "../../packages/themes/theme-academic/index.plugin.js",
      ],
    }),
    sitemap({
      filter: (page) => !page.includes("/_") && !page.includes("/api/"),
    }),
    svelte(),
    icon(),
  ],
});
