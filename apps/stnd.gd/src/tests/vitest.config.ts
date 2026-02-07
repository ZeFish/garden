import { defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Vitest configuration for Standard Garden unit tests
 * Tests pure functions with no external dependencies (no DB, no Cloudflare bindings)
 */
// Define project root as two levels up from this config file (src/config -> src -> root)
const projectRoot = path.resolve(__dirname, "../../");

export default defineConfig({
  test: {
    root: projectRoot,
    // Use happy-dom for browser-like environment (lightweight DOM simulation)
    environment: "happy-dom",

    // Enable global test APIs (describe, it, expect, etc.)
    globals: true,

    // Test file patterns - only files in unit test directory
    include: ["src/tests/unit/**/*.{test,spec}.{js,ts}"],

    // Exclude old test files not using Vitest
    exclude: ["node_modules/", "dist/", "**/*.config.*"],

    // Coverage configuration (optional, for future use)
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov", "html"],
      exclude: [
        "node_modules/",
        "dist/",
        "**/*.config.*",
        "**/*.spec.*",
        "**/*.test.*",
      ],
    },
  },
  resolve: {
    // Allow importing .js files from TypeScript
    extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
    alias: {
      "@stnd/core": path.resolve(projectRoot, "../../packages/core/src"),
      "cloudflare:workers": path.resolve(
        projectRoot,
        "src/tests/mocks/cloudflare-workers.js",
      ),
      "virtual:standard/plugins": path.resolve(
        projectRoot,
        "src/tests/mocks/virtual-standard-plugins.js",
      ),
    },
  },
});
