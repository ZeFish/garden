import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [svelte()],
  resolve: {
    // Svelte's client runtime (mount, effects), as a browser would get it.
    conditions: ["browser"],
    alias: {
      "virtual:stnd/config": fileURLToPath(new URL("./tests/config.stub.js", import.meta.url)),
    },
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
