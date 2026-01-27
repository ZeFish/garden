/// <reference types="vitest" />
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Use happy-dom for lightweight DOM simulation in tests
    environment: "happy-dom",

    // Run tests in these folders
    include: [
      "tests/unit/**/*.{test,spec}.{js,ts}",
      "tests/integration/**/*.{test,spec}.{js,ts}",
      "src/**/*.test.{js,ts}",
    ],

    // Helpful for debugging
    globals: true,

    // Silence console output during tests (optional)
    silent: false,
  },
});
