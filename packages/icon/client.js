/**
 * ICONIFY CONFIGURATION
 * Optimizes icon loading for client-side Svelte components.
 *
 * Configures the Iconify API to:
 * 1. Use reliable CDN endpoints
 * 2. Cache icons aggressively
 * 3. Preload critical icons for instant display
 */

import Log from "@stnd/log";

const log = Log({ scope: "Iconify" });

/**
 * Configure Iconify globally
 * @param {object} options
 * @param {string[]} options.preload - List of icons to preload
 */
export async function initIconify({ preload = [] } = {}) {
  if (typeof window === "undefined") return; // SSR guard

  try {
    const { addAPIProvider, loadIcons } =
      await import("@iconify/svelte/dist/functions");

    addAPIProvider("", {
      resources: [
        "https://api.iconify.design",
        "https://api.simplesvg.com",
        "https://api.unisvg.com",
      ],
      rotate: 750,
      timeout: 5000,
    });

    if (preload.length > 0) {
      log.info(`Preloading ${preload.length} critical icons...`);
      await loadIcons(preload);
    }

    log.success("Iconify initialized");
  } catch (error) {
    log.warn("Failed to load Iconify configuration:", error);
  }
}

/**
 * Preload additional icons on-demand
 */
export async function preloadIcons(iconList) {
  if (typeof window === "undefined") return Promise.resolve();

  try {
    const { loadIcons } = await import("@iconify/svelte/dist/functions");
    return loadIcons(iconList);
  } catch (error) {
    log.warn("Failed to preload icons:", error);
    return Promise.resolve();
  }
}
