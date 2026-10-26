import { defineConfig } from "vitest/config";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [svelte({ hot: false })],
  resolve: {
    // Svelte's client runtime (mount, effects), as a browser would get it.
    conditions: ["browser"],
    alias: {
      "virtual:stnd/modules-metadata": fileURLToPath(new URL("./tests/modules-metadata.stub.js", import.meta.url)),
      "astro:actions": fileURLToPath(new URL("./tests/astro-actions.stub.js", import.meta.url)),
    },
  },
  test: {
    environment: "happy-dom",
    environmentOptions: {
      happyDOM: {
        url: "http://localhost/", // storage and cookies need an origin
        settings: { disableCSSFileLoading: true, disableJavaScriptFileLoading: true }, // tests never touch the network
      },
    },
    include: ["**/*.test.js"],
    exclude: ["node_modules/**"],
    setupFiles: ["./tests/setup.js"],
  },
});
