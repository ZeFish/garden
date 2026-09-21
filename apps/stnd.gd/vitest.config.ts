import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "modules/**/*.test.ts",
      "modules/**/*.spec.ts",
      "src/**/*.test.ts",
      "src/**/*.spec.ts",
      "workers/**/*.test.ts"
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@modules": path.resolve(__dirname, "./modules"),
      "cloudflare:workers": path.resolve(
        __dirname,
        "./modules/core/models/__tests__/cloudflare-workers-mock.ts"
      ),
      "astro:actions": path.resolve(
        __dirname,
        "./modules/core/models/__tests__/astro-actions-mock.ts"
      ),
      "virtual:stnd/config": path.resolve(
        __dirname,
        "./modules/core/models/__tests__/stnd-config-mock.ts"
      ),
    },
  },
});
