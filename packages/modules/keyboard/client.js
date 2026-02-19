/**
 * Keyboard - Self-initializing Module
 *
 * Initializes the global keyboard shortcut listener.
 * Register shortcuts from your app's boot.js via registerShortcut().
 */
import { initKeyboard } from "@stnd/client/keyboard";

if (typeof window !== "undefined") {
  initKeyboard();

  document.addEventListener("astro:after-swap", () => {
    initKeyboard();
  });
}
