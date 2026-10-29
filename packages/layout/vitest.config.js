import { defineConfig } from "vitest/config";

export default defineConfig({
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
