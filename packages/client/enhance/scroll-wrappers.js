/**
 * Scroll Wrappers — DOM Enhancer
 *
 * Adds directional shadow indicators to `.scroll` elements that overflow
 * horizontally. Shadows signal to the user which direction(s) they can
 * scroll.
 *
 * Features:
 * - Right shadow when scrolled fully left (content ahead)
 * - Left shadow when scrolled fully right (content behind)
 * - Idempotent — uses `data-scroll-initialized` marker to skip re-work
 * - Passive scroll listeners for performance
 * - Responds to window resize
 * - Works with View Transitions (call refresh after navigation)
 *
 * @module @stnd/client/enhance/scroll-wrappers
 */

import Log from "@stnd/log";

const log = Log({ scope: "ScrollWrappers" });

/**
 * Enhance a single `.scroll` element with shadow indicators.
 * @param {HTMLElement} wrapper
 */
function enhanceWrapper(wrapper) {
  const updateShadows = () => {
    const hasOverflow = wrapper.scrollWidth > wrapper.clientWidth;

    if (!hasOverflow) {
      wrapper.classList.remove("show-left-shadow", "show-right-shadow");
      return;
    }

    const scrollLeft = wrapper.scrollLeft;
    const maxScroll = wrapper.scrollWidth - wrapper.clientWidth;

    // At the start → content to the right → show right shadow
    wrapper.classList.toggle("show-right-shadow", scrollLeft === 0);
    // At the end → content to the left → show left shadow
    wrapper.classList.toggle("show-left-shadow", scrollLeft >= maxScroll - 1);
  };

  // Set initial state
  updateShadows();

  // Listen to scroll and resize
  wrapper.addEventListener("scroll", updateShadows, { passive: true });
  window.addEventListener("resize", updateShadows);

  // Mark as initialized so we never process it twice
  wrapper.dataset.scrollInitialized = "true";
}

/**
 * Scan a root element (or the full document) for `.scroll` elements
 * that haven't been enhanced yet, and attach shadow indicators.
 *
 * @param {Element|Document} [root=document] — Scope to search within
 * @returns {number} Number of newly enhanced scroll wrappers
 */
export function initScrollWrappers(root = document) {
  const wrappers = root.querySelectorAll(
    ".scroll:not([data-scroll-initialized])",
  );

  let count = 0;

  for (const wrapper of wrappers) {
    enhanceWrapper(wrapper);
    count++;
  }

  if (count > 0) {
    log.info(`Enhanced ${count} scroll wrapper(s)`);
  }

  return count;
}

/**
 * Alias for initScrollWrappers — call after View Transition navigation
 * to enhance any new scroll containers that appeared in the DOM.
 */
export const refreshScrollWrappers = initScrollWrappers;
