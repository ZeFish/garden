/**
 * Enhance — Client Script
 *
 * Loaded by the Standard module system via `scripts: ["./client.js"]`.
 * Astro's `injectScript("page", ...)` ensures this runs on every page.
 *
 * Responsibilities:
 * 1. Initialize all DOM enhancers on first load
 * 2. Re-run them after View Transition navigation (astro:after-swap)
 *    so that newly swapped-in content gets the same treatment
 *
 * The actual enhancement logic lives in @stnd/client/enhance (SHARED layer).
 * This file is just the thin wiring layer.
 */

import { initEnhancements, refreshEnhancements } from "@stnd/client/enhance";

if (typeof window !== "undefined") {
  // Initial page load — enhance everything on the page
  initEnhancements();

  // After View Transition navigation — enhance new content
  document.addEventListener("astro:after-swap", () => {
    refreshEnhancements();
  });
}
