import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const stub = fileURLToPath(new URL("./tests/stubs.js", import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "virtual:stnd/modules-metadata": stub,
      "virtual:stnd/components": stub,
      "virtual:stnd/hooks": stub,
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.js"] },
});
