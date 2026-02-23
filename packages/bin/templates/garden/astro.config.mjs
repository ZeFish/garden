import { defineConfig } from "astro/config";
import standard from "@stnd/core";
import svelte from "@astrojs/svelte";

// https://astro.build/config
export default defineConfig({
  site: "https://example.com",
  integrations: [
    standard({
      logLevel: "DEBUG",
      moduleFolder: "modules",
      moduleLoad: [
        "@stnd/modules/styles",
        "@stnd/modules/robots",
        "@stnd/modules/headers",
        "@stnd/modules/manifest",
        "@stnd/modules/sitemap",
        "@stnd/fonts/inter",
        "@stnd/fonts/instrument-sans",
      ],
    }),
    svelte(),
  ],
});
