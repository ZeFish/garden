/**
 * Keyboard - Self-initializing Module
 *
 * Initializes the global keyboard shortcut listener.
 * Register shortcuts from your app's boot.js via registerShortcut().
 */
import { initKeyboard } from "../../keyboard.js";

if (typeof window !== "undefined") {
    initKeyboard();
}
