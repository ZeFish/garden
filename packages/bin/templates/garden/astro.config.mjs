import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import standard from "@stnd/core";

// https://astro.build/config
export default defineConfig({
  site: "https://example.com",
  output: "server",
  adapter: cloudflare(),
  integrations: [
    standard({
      title: "{{PROJECT_NAME}}",
      // Gold Standard modules load automatically — styles, fonts, the launcher,
      // SEO (robots/sitemap/manifest), code highlighting, math, and more.
      // Svelte is wired in by @stnd/core too; no need to add it here.
      //
      // Add your own on top:
      // moduleLoad: ["@stnd/themes/editorial", "@stnd/fonts/instrument-serif"],
    }),
  ],
});
