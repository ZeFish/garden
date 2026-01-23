/**
 * Sitemap core plugin
 *
 * Registers the @astrojs/sitemap integration via the Standard plugin system.
 * Uses global Standard config (if present) to allow consumers to override options.
 */
import sitemap from "@astrojs/sitemap";

const standardConfig = globalThis.__STANDARD_CONFIG__ || {};

const sitemapOptions = {
  // Default: exclude API and underscore-prefixed routes
  filter: (page) => !page.includes("/_") && !page.includes("/api/"),
  ...(standardConfig.sitemap || {}),
};

export default {
  id: "sitemap-integration",
  name: "Sitemap Integration",
  description: "Adds sitemap generation via the Standard plugin system.",
  integrations: [sitemap(sitemapOptions)],
};
