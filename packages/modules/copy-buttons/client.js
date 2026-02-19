/**
 * Copy Buttons - Self-initializing Module
 *
 * Automatically adds copy buttons to code blocks on load and after navigation.
 */
import {
  initCopyButtons,
  refreshCopyButtons,
} from "@stnd/client/copy-buttons.js";

if (typeof window !== "undefined") {
  initCopyButtons();

  document.addEventListener("astro:after-swap", () => {
    refreshCopyButtons();
  });
}
