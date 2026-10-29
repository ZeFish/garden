/**
 * @module color-mode
 * @description The colour mode of a page: `auto` (the system decides), `light` or `dark`. It is
 * one attribute, `data-color-mode` on the root element, which the stylesheets read (see
 * `@stnd/styles`); this module is the one place that sets it, remembers it and says when it
 * changes. `ColorModeToggle` is the switch built on it; a launcher command, a settings page or a
 * wall screen that forces dark use the same functions.
 *
 * Where it is remembered is the caller's choice: `"local"` (the default) is the browser's
 * `localStorage`, `"none"` leaves it to the caller (an app that keeps the choice on the account
 * server-side), and any object with `getItem`/`setItem` works too.
 *
 * @example
 *   import { setMode, readMode, nextMode } from "@stnd/ui/color-mode.js";
 *   setMode(nextMode(readMode()));
 */

export const MODES = ["auto", "light", "dark"];

/** Where the browser keeps the choice. */
export const STORAGE_KEY = "stnd:color-mode";

/** Keys earlier code used: read so nobody loses their choice, never written. */
const LEGACY_KEYS = ["color-mode"];

/** Every key the choice may be found under, the current one first (for the pre-paint script). */
export const STORAGE_KEYS = [STORAGE_KEY, ...LEGACY_KEYS];

/** Fired on the document when `setMode` runs, with `detail: { mode }`. */
export const CHANGE_EVENT = "stnd:color-mode-change";

const ATTRIBUTE = "data-color-mode";

/** @param {unknown} value @returns {value is "auto" | "light" | "dark"} */
export const isMode = (value) => MODES.includes(/** @type {string} */ (value));

/** The next mode in the cycle auto, light, dark, auto. */
export function nextMode(mode) {
  return MODES[(MODES.indexOf(mode) + 1) % MODES.length] ?? "auto";
}

function browserStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // blocked storage throws on access
  }
}

/**
 * The mode the person chose on this device, or `null` if they never did.
 * @param {{ getItem(key: string): string | null } | null} [storage]
 */
export function readStoredMode(storage = browserStorage()) {
  if (!storage) return null;
  try {
    for (const key of STORAGE_KEYS) {
      const value = storage.getItem(key);
      if (isMode(value)) return value;
    }
  } catch {
    // storage that throws is storage that is not there
  }
  return null;
}

/**
 * The mode in force: what the page carries (the server's, or the one the pre-paint script
 * restored), else the stored one, else "auto".
 * @param {{ getAttribute(name: string): string | null }} [root]
 */
export function readMode(root = globalThis.document?.documentElement, storage = browserStorage()) {
  const carried = root?.getAttribute(ATTRIBUTE);
  if (isMode(carried)) return carried;
  return readStoredMode(storage) ?? "auto";
}

/**
 * What "auto" means right now: "light" or "dark", by the system's preference.
 * @param {"auto" | "light" | "dark"} mode
 */
export function resolveMode(mode, win = globalThis.window) {
  if (mode !== "auto") return mode;
  return win?.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/**
 * Set the mode: the attribute, then, unless `storage` is "none", the browser's memory; then tell
 * the document so a switch elsewhere on the page can follow.
 * @param {"auto" | "light" | "dark"} mode
 * @param {{ root?: HTMLElement, storage?: "local" | "none" | { setItem(key: string, value: string): void } }} [options]
 */
export function setMode(mode, { root = globalThis.document?.documentElement, storage = "local" } = {}) {
  if (!isMode(mode)) throw new RangeError(`Unknown colour mode: ${mode}`);
  root?.setAttribute(ATTRIBUTE, mode);
  const target = storage === "local" ? browserStorage() : storage === "none" ? null : storage;
  try {
    target?.setItem(STORAGE_KEY, mode);
  } catch {
    // a full or blocked storage must not stop the switch
  }
  root?.ownerDocument?.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { mode } }));
  return mode;
}

/**
 * Call `callback(mode)` whenever the attribute changes, whoever changed it (the switch, a
 * command, the server-rendered page after a navigation). Returns the function that stops it.
 * @param {(mode: "auto" | "light" | "dark") => void} callback
 */
export function watchMode(callback, root = globalThis.document?.documentElement) {
  if (!root || typeof MutationObserver === "undefined") return () => {};
  const observer = new MutationObserver(() => {
    const value = root.getAttribute(ATTRIBUTE);
    callback(isMode(value) ? value : "auto");
  });
  observer.observe(root, { attributes: true, attributeFilter: [ATTRIBUTE] });
  return () => observer.disconnect();
}
