/**
 * 🌿 Enhance — Client-Side DOM Enhancements
 *
 * Adds interactive enhancements to rendered content:
 *   - Copy buttons on code blocks (<pre><code>)
 *   - Click-to-zoom lightbox for images
 *   - Scroll shadow indicators on horizontal scrollers
 *
 * All enhancements are idempotent and View Transition–aware:
 * they re-run after astro:after-swap so newly navigated pages
 * receive the same treatment as the initial load.
 *
 * The utility code lives in @stnd/client/enhance (SHARED layer).
 * This module is the declarative bridge that makes it loadable
 * via moduleLoad in any Standard app's astro.config.
 *
 * Usage in astro.config.mjs:
 *   moduleLoad: [
 *     "@stnd/modules/enhance",
 *     // ...
 *   ]
 */
export default {
  id: "stnd-enhance",
  name: "DOM Enhancements",
  description:
    "Copy buttons, image zoom, scroll wrappers — client-side DOM enhancements for the reading experience.",

  scripts: [
    "@stnd/modules/enhance/client.js",
    "https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js" // Test external script
  ],
};
