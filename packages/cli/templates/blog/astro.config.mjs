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
      // AI front doors: /llms.txt and /api/mcp, fed by what your modules
      // declare on the `stnd:agents:register` hook (see modules/*/agents.js).
      moduleLoad: ["@stnd/modules/llms", "@stnd/modules/mcp"],
    }),
  ],
});
