import { defineConfig } from "astro/config";
import standard from "@stnd/astro";
import svelte from "@astrojs/svelte";

// https://astro.build/config
export default defineConfig({
    site: "https://example.com",
    integrations: [
        standard({
            // The standard integration automatically loads plugins from src/plugins
            logLevel: "INFO"
        }),
        svelte(),
    ],
});
