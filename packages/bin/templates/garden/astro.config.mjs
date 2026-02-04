import { defineConfig } from "astro/config";
import standard from "@stnd/astro";
import svelte from "@astrojs/svelte";

// https://astro.build/config
export default defineConfig({
  site: "https://example.com",
  integrations: [
    standard({
      logLevel: "DEBUG",
      pluginFolder: "plugins",
      pluginLoad: [
        "@stnd/plugins/design",
        "@stnd/plugins/robots",
        "@stnd/plugins/headers",
        "@stnd/plugins/manifest",
        "@stnd/plugins/sitemap",
        "@stnd/fonts/inter",
        "@stnd/fonts/instrument-sans",
      ],
    }),
    svelte(),
  ],
});
