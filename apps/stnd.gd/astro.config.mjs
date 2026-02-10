import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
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
      title: "Standard Garden",
      logLevel: "DEBUG",
      moduleFolder: "modules",
      moduleLoad: [
        "@stnd/modules/rss",
        "@stnd/modules/humans",
        "@stnd/modules/security-txt",
        "@stnd/fonts/kalice",
        "@stnd/fonts/cargo-diatype",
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
    svelte(),
    icon(),
  ],
});
