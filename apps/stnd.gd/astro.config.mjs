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
  vite: {
    server: {
      fs: {
        allow: ["../.."],
      },
      watch: {
        ignored: ["!**/packages/**"],
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
    },
  },
  integrations: [
    standard({
      // Standard integration options (defaults noted)
      logLevel: "DEBUG",
      pluginFolder: "folio",
      pluginLoad: [
        "@stnd/folio/design",
        "@stnd/folio/robots",
        "@stnd/folio/headers",
        "@stnd/folio/manifest",
        "@stnd/fonts/kalice",
        "@stnd/fonts/cargo-diatype",
        "@stnd/fonts/inter",
        "@stnd/fonts/instrument-sans",
        "@stnd/fonts/ibm-plex-mono",
        "@stnd/themes/humanist",
        "@stnd/themes/technical",
        "@stnd/themes/gallery",
        "@stnd/themes/editorial",
        "@stnd/themes/international",
        "@stnd/themes/academic",
      ],
    }),
    sitemap({
      filter: (page) => !page.includes("/_") && !page.includes("/api/"),
    }),
    svelte(),
    icon(),
  ],
});
