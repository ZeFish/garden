/**
 * Scroll Wrappers — DOM Enhancer
 *
 * Adds directional shadow indicators to scrollable elements that overflow
 * horizontally. Shadows signal to the user which direction(s) they can scroll.
 *
 * Targets:
 * - Explicit `.scroll` elements (apply class to any container)
 * - HTML `<table>` elements (auto-detected and wrapped)
 *
 * Features:
 * - Right shadow when scrolled fully left (content ahead)
 * - Left shadow when scrolled fully right (content behind)
 * - Idempotent — uses `data-scroll-initialized` marker to skip re-work
 * - Passive scroll listeners for performance
 * - Responds to window resize
 * - Works with View Transitions (call refresh after navigation)
 *
 * @module @stnd/client/scroll-wrappers
 */

import Log from "@stnd/log";

const log = Log({ scope: "ScrollWrappers" });

/**
 * Enhance a single scrollable element with shadow indicators.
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
 * Wrap a table in a scrollable container if it overflows horizontally.
 * Preserves the table's existing classes and attributes.
 *
 * @param {HTMLTableElement} table
 * @returns {HTMLElement} The scroll wrapper (or the table itself if no wrapping needed)
 */
function wrapTable(table) {
  // Check if table already has a scroll wrapper (avoid double-wrapping)
  if (table.parentElement?.classList.contains("scroll")) {
    return table.parentElement;
  }

  // Create wrapper
  const wrapper = document.createElement("div");
  wrapper.className = "scroll";
  wrapper.style.overflowX = "auto";
  wrapper.style.overflowY = "hidden";

  // Insert wrapper before table
  table.parentNode?.insertBefore(wrapper, table);
  // Move table into wrapper
  wrapper.appendChild(table);

  return wrapper;
}

/**
 * Scan a root element (or the full document) for elements to enhance:
 * 1. `.scroll` elements (explicit scroll wrappers)
 * 2. `<table>` elements (auto-wrap and enhance)
 *
 * @param {Element|Document} [root=document] — Scope to search within
 * @returns {number} Number of newly enhanced scrollable elements
 */
export function initScrollWrappers(root = document) {
  let count = 0;

  // 1. Enhance explicit `.scroll` elements
  const scrollElements = root.querySelectorAll(
    ".scroll:not([data-scroll-initialized])",
  );
  for (const element of scrollElements) {
    enhanceWrapper(element);
    count++;
  }

  // 2. Auto-wrap and enhance tables
  const tables = root.querySelectorAll("table:not([data-scroll-initialized])");
  for (const table of tables) {
    const wrapper = wrapTable(table);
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
 * to enhance any new scrollable elements that appeared in the DOM.
 */
export const refreshScrollWrappers = initScrollWrappers;
