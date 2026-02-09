import { defineConfig } from "astro/config";
import standard from "@stnd/astro";
import svelte from "@astrojs/svelte";

// https://astro.build/config
export default defineConfig({
  site: "https://example.com",
  integrations: [
    standard({
      logLevel: "DEBUG",
      pluginFolder: "folio",
      pluginLoad: [
        "@stnd/folio/design",
        "@stnd/folio/robots",
        "@stnd/folio/headers",
        "@stnd/folio/manifest",
        "@stnd/folio/sitemap",
        "@stnd/fonts/inter",
        "@stnd/fonts/instrument-sans",
      ],
    }),
    svelte(),
  ],
});
