/**
 * DOM Enhancers — Orchestrator
 *
 * Coordinates all client-side DOM enhancements that need to run on
 * initial page load and again after View Transition navigation.
 *
 * Each enhancer is idempotent — it skips elements it has already
 * processed, so calling refresh() on every navigation is safe and cheap.
 *
 * Usage (from boot.js):
 *   import { initEnhancements, refreshEnhancements } from '@stnd/client/enhance';
 *
 *   // On initial boot
 *   initEnhancements();
 *
 *   // After View Transition navigation
 *   refreshEnhancements();
 *
 * @module @stnd/client/enhance
 */

import { initCopyButtons, refreshCopyButtons } from "./copy-buttons.js";
import { initImageZoom, rescanImages } from "./image-zoom.js";
import { initScrollWrappers, refreshScrollWrappers } from "./scroll-wrappers.js";
import Log from "@stnd/log";

const log = Log({ scope: "Enhance" });

/**
 * Initialize all DOM enhancers on first page load.
 *
 * - Creates the ImageZoom singleton (click-to-zoom lightbox)
 * - Enhances all <pre><code> blocks with copy buttons
 * - Enhances all .scroll elements with shadow indicators
 *
 * Safe to call multiple times — each enhancer is idempotent.
 */
export function initEnhancements() {
  initImageZoom();
  initCopyButtons();
  initScrollWrappers();
  log.info("All DOM enhancers initialized");
}

/**
 * Refresh all DOM enhancers after navigation.
 *
 * Call this from afterNavigation() (View Transitions astro:after-swap)
 * so that new content injected by the router gets enhanced.
 *
 * - Rescans for new zoomable images
 * - Adds copy buttons to any new code blocks
 * - Attaches shadow indicators to any new scroll wrappers
 */
export function refreshEnhancements() {
  rescanImages();
  refreshCopyButtons();
  refreshScrollWrappers();
}

// Re-export individual enhancers for fine-grained use
export { initCopyButtons, refreshCopyButtons } from "./copy-buttons.js";
export { initImageZoom, rescanImages, getImageZoom, ImageZoom } from "./image-zoom.js";
export { initScrollWrappers, refreshScrollWrappers } from "./scroll-wrappers.js";
