/**
 * Standard OS Runtime Store
 *
 * A tiny provide/inject service registry for the Standard framework.
 * Any module can provide a service (store, function, value), and any
 * module can inject it — no props, no config serialization, no coupling.
 *
 * This is the framework's nervous system: a shared Map that lives for
 * the lifetime of the page. Modules write to it in their boot scripts,
 * components read from it when they mount.
 *
 * @example
 *   // In your app's boot script (e.g. modules/core/client/boot.js):
 *   import { provide } from "@stnd/utils/store";
 *   import { visitorStore } from "@modules/core/models/Visitor.js";
 *   provide("user", visitorStore);
 *
 * @example
 *   // In any component or module:
 *   import { inject } from "@stnd/utils/store";
 *   const userStore = inject("user");
 *
 * @example
 *   // With a fallback:
 *   const search = inject("search", async () => []);
 *
 * @example
 *   // Check what's registered (dev/debug):
 *   import { entries } from "@stnd/utils/store";
 *   console.log(entries()); // [["user", ...], ["search", ...]]
 *
 * @module @stnd/utils/store
 */

const store = new Map();

/**
 * Register a service in the runtime store.
 *
 * Call this in boot scripts or module init code — before consumers mount.
 * Calling provide twice with the same key overwrites the previous value.
 *
 * @param {string} key   — A well-known key (e.g. "user", "search", "locale")
 * @param {*}      value — Anything: a Svelte store, a function, a primitive, an object
 */
export function provide(key, value) {
  store.set(key, value);
}

/**
 * Retrieve a service from the runtime store.
 *
 * Returns the registered value, or `fallback` if nothing was provided.
 *
 * @param {string} key      — The key to look up
 * @param {*}      fallback — Returned when the key hasn't been provided (default: null)
 * @returns {*}
 */
export function inject(key, fallback = null) {
  return store.has(key) ? store.get(key) : fallback;
}

/**
 * Check whether a key has been provided.
 *
 * @param {string} key
 * @returns {boolean}
 */
export function has(key) {
  return store.has(key);
}

/**
 * Remove a service from the store.
 *
 * @param {string} key
 * @returns {boolean} — true if the key existed
 */
export function revoke(key) {
  return store.delete(key);
}

/**
 * List all registered entries (for debugging).
 *
 * @returns {[string, *][]}
 */
export function entries() {
  return [...store.entries()];
}

/**
 * Clear the entire store. Use with caution — mainly for tests.
 */
export function clear() {
  store.clear();
}
