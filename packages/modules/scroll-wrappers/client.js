/**
 * Scroll Wrappers - Self-initializing Module
 *
 * Automatically adds shadow indicators to scrollable areas on load and after navigation.
 */
import {
  initScrollWrappers,
  refreshScrollWrappers,
} from "@stnd/client/scroll-wrappers.js";

if (typeof window !== "undefined") {
  initScrollWrappers();

  document.addEventListener("astro:after-swap", () => {
    refreshScrollWrappers();
  });
}
