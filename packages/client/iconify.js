/**
 * ICONIFY CONFIGURATION
 * Optimizes icon loading for Standard Garden
 *
 * This file configures the Iconify API to:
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
    // Dynamically import Iconify to avoid SSR issues
    const { addAPIProvider, loadIcons } =
      await import("@iconify/svelte/dist/functions.js");

    // Configure Iconify API endpoints for the default provider
    // Note: Empty string '' configures the default public Iconify API provider
    // This serves all icon sets (ph, mdi, lucide, etc.) from reliable CDN endpoints
    addAPIProvider("", {
      resources: [
        "https://api.iconify.design",
        "https://api.simplesvg.com",
        "https://api.unisvg.com",
      ],
      rotate: 750, // Rotate to next endpoint after 750ms if one fails
      timeout: 5000, // Request timeout
    });

    // Preload critical icons that appear immediately
    if (preload.length > 0) {
      log.info(`Preloading ${preload.length} critical icons...`);
      await loadIcons(preload);
    }

    log.success("Iconify initialized");
  } catch (error) {
    log.warn("Failed to load Iconify configuration:", error);
    // Icons will still work via fallback CDN script in HTML head
  }
}

/**
 * Preload additional icons on-demand
 * Use this in components that need specific icons
 */
export async function preloadIcons(iconList) {
  if (typeof window === "undefined") return Promise.resolve();

  try {
    const { loadIcons } = await import("@iconify/svelte/dist/functions.js");
    return loadIcons(iconList);
  } catch (error) {
    log.warn("Failed to preload icons:", error);
    return Promise.resolve(); // Return resolved promise to not break callers
  }
}
