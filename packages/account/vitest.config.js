import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    // Svelte's client runtime (mount, effects), as a browser would get it.
    conditions: ["browser"],
    alias: [
      { find: "virtual:stnd/config", replacement: here("./tests/config.stub.js") },
      // The real client builds a better-auth client; a view test hands it its own.
      { find: /^\.\.\/client\.svelte\.js$/, replacement: here("./tests/client.stub.js") },
    ],
  },
  test: {
    environment: "happy-dom",
    environmentOptions: {
      happyDOM: {
        url: "http://localhost/", // storage needs an origin
        settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true },
      },
    },
    include: ["tests/**/*.test.js"],
    setupFiles: ["./tests/setup.js"],
  },
});
