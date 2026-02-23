import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import standard from "@stnd/core";
import svelte, { vitePreprocess } from "@astrojs/svelte";
import icon from "astro-icon";

// https://astro.build/config
export default defineConfig({
  site: "https://standard.garden",
  output: "server",
  adapter: cloudflare({
    imageService: "compile",
  }),
  vite: {
    build: {
      chunkSizeWarningLimit: 1500,
    },
    ssr: {
      external: ["cloudflare:workers"],
    },
    plugins: [adeSsrDeps()],
  },
  integrations: [
    standard({
      title: "Standard Garden",
      logLevel: "INFO",
      moduleFolder: "modules",
      moduleLoad: ["@stnd/account"],
    }),
    svelte(),
    icon(),
  ],
});

/**
 * Vite plugin that pre-declares SSR dependencies for the Cloudflare Workers
 * module runner. Without this, Vite discovers deps one-by-one during the first
 * request, each discovery triggers a re-optimization that replaces chunk files,
 * and any in-flight request crashes with "The file does not exist" because the
 * chunk it was loading just got deleted.
 *
 * The Cloudflare adapter already includes Astro internals (astro, astro/runtime/**,
 * etc.) but not app-specific dependencies. We add them here so everything is
 * pre-bundled before the first request hits the worker.
 */
function adeSsrDeps() {
  return {
    name: "ade-ssr-deps",
    apply: "serve",
    configEnvironment(name) {
      const isServer = ["ssr", "astro", "prerender"].includes(name);
      if (isServer) {
        return {
          optimizeDeps: {
            include: [
              // --- Svelte ---
              "svelte",
              "svelte/store",
              "svelte/internal",
              "svelte/internal/server",

              "svelte/transition",
              "svelte/easing",
              "bezier-easing",

              // --- App deps ---
              "nanostores",

              // --- Astro virtual modules (discovered at runtime otherwise) ---
              "astro/virtual-modules/transitions.js",
              "astro/virtual-modules/transitions-router.js",
              "astro/virtual-modules/transitions-types.js",
              "astro/virtual-modules/transitions-events.js",
              "astro/virtual-modules/transitions-swap-functions.js",
              "astro/virtual-modules/middleware.js",
              "astro/content/runtime",
              "astro/zod",
              "astro/toolbar",
              "zod",
              "resend",
              "stripe",

              // --- Astro actions (discovered at first request otherwise) ---
              "astro/actions/runtime/entrypoints/server.js",

              // --- Iconify JSON packages (needed for icon resolution) ---
              "@iconify-json/bx",
              "@iconify-json/iconoir",
              "@iconify-json/lucide",
              "@iconify-json/mdi",
              "@iconify-json/ph",
              "@iconify/svelte",

              // --- @stnd/press transitive deps ---
              "markdown-it",
              "markdown-it-anchor",
              "markdown-it-obsidian-callouts",
              "markdown-it-footnote",
              "prismjs",
              "prismjs/components/prism-bash.js",
              "prismjs/components/prism-yaml.js",
              "prismjs/components/prism-json.js",
              "prismjs/components/prism-markdown.js",
              "prismjs/components/prism-javascript.js",
              "prismjs/components/prism-typescript.js",
              "prismjs/components/prism-css.js",
              "yaml",
              "linkedom",
              "dompurify",
            ],
          },
        };
      }

      if (name === "client") {
        return {
          optimizeDeps: {
            include: [
              "svelte",
              "svelte/store",
              "nanostores",
              "@iconify/svelte",
              "@iconify/svelte/dist/functions",

              // --- Astro dev toolbar + actions client entrypoint ---
              "astro/toolbar",
              "astro/actions/runtime/entrypoints/client.js",

              // --- Astro transitions ---
              "astro/virtual-modules/transitions-router.js",
              "astro/virtual-modules/transitions-types.js",
              "astro/virtual-modules/transitions-events.js",
              "astro/virtual-modules/transitions-swap-functions.js",

              // --- CodeMirror (editor) ---
              "codemirror",
              "@codemirror/state",
              "@codemirror/view",
              "@codemirror/autocomplete",
              "@codemirror/language",
              "@codemirror/lang-markdown",
              "@codemirror/lang-yaml",

              // --- Svelte runtime modules ---
              "svelte/transition",
              "svelte/easing",

              // --- Animation ---
              "bezier-easing",

              // --- Export / compression ---
              "fflate",

              // --- YAML front-matter parsing ---
              "yaml",
            ],
          },
        };
      }
    },
  };
}
