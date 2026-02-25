/**
 * @stnd/store — Standard Runtime Store
 *
 * A typed provide/inject service registry for the Standard framework.
 * Any module can provide a service (store, function, value), and any
 * module can inject it — no props, no config serialization, no coupling.
 *
 * This is the framework's nervous system: a shared Map that lives for
 * the lifetime of the page. Modules write to it in their boot scripts
 * (or via the `store:` field in module manifests), components read from
 * it when they mount.
 *
 * @example
 *   // Provided automatically via module manifest store: field.
 *   // Or manually in a boot script:
 *   import { provide } from "@stnd/store";
 *   import { userStore } from "@stnd/account/models/User.js";
 *   provide("user", userStore);
 *
 * @example
 *   // In any component or module:
 *   import { inject } from "@stnd/store";
 *   const userStore = inject("user");
 *
 * @example
 *   // With a fallback:
 *   const search = inject("search", async () => []);
 *
 * @example
 *   // Inspect what's registered (dev/debug):
 *   import { entries } from "@stnd/store";
 *   console.log(entries()); // [["user", ...], ["search", ...], ...]
 *
 * @module @stnd/store
 */

import Log from "@stnd/log";

const log = Log({ scope: "store" });

const _store = new Map();

/**
 * Register a service in the runtime store.
 *
 * Call this in boot scripts or module init code — before consumers mount.
 * Calling provide twice with the same key overwrites the previous value.
 *
 * @param {string} key   — A well-known key (e.g. "user", "search", "dialog")
 * @param {*}      value — Anything: a Svelte store, a function, a primitive, an object
 */
export function provide(key, value) {
  if (_store.has(key)) {
    log.warn(`[provide] overwriting existing key: "${key}"`);
  } else {
    log.debug(`[provide] "${key}"`);
  }
  _store.set(key, value);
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
  if (!_store.has(key)) {
    if (fallback === null) {
      log.warn(`[inject] "${key}" not found — returning null`);
    } else {
      log.debug(`[inject] "${key}" not found — returning fallback`);
    }
    return fallback;
  }
  log.debug(`[inject] "${key}"`);
  return _store.get(key);
}

/**
 * Check whether a key has been provided.
 *
 * @param {string} key
 * @returns {boolean}
 */
export function has(key) {
  return _store.has(key);
}

/**
 * Remove a service from the store.
 *
 * @param {string} key
 * @returns {boolean} — true if the key existed
 */
export function revoke(key) {
  const existed = _store.delete(key);
  if (existed) {
    log.debug(`[revoke] "${key}"`);
  }
  return existed;
}

/**
 * List all registered entries (for debugging).
 *
 * @returns {[string, *][]}
 */
export function entries() {
  return [..._store.entries()];
}

/**
 * Clear the entire store. Use with caution — mainly for tests.
 */
export function clear() {
  log.warn("[clear] store wiped");
  _store.clear();
}
