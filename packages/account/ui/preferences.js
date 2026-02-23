import Log from "@stnd/log";

const log = Log({ scope: "AccountPreferences" });

/**
 * Create a simple, per-app preference helper.
 *
 * - Local-first (localStorage) for instant UX.
 * - Syncs to a given API endpoint which is responsible for writing to KV and/or D1.
 *
 * This helper is intentionally app-agnostic: each app passes its own endpoint.
 */
export function createPreferenceHelper({ storageNamespace, endpoint }) {
  if (!storageNamespace) {
    throw new Error("storageNamespace is required for createPreferenceHelper");
  }
  if (!endpoint) {
    throw new Error("endpoint is required for createPreferenceHelper");
  }

  const STORAGE_KEY = `stnd:prefs:${storageNamespace}`;

  function readLocal() {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      log.warn("Failed to parse local preferences", e);
      return null;
    }
  }

  function writeLocal(prefs) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs || {}));
    } catch (e) {
      log.warn("Failed to write local preferences", e);
    }
  }

  async function fetchRemote() {
    try {
      const res = await fetch(endpoint, {
        credentials: "include",
      });
      if (!res.ok) return null;
      const json = await res.json();
      return (json && json.preferences) || null;
    } catch (e) {
      log.warn("Failed to fetch remote preferences", e);
      return null;
    }
  }

  async function pushRemote(patch) {
    try {
      await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patch }),
      });
    } catch (e) {
      log.warn("Failed to push remote preferences", e);
    }
  }

  return {
    /**
     * Local-first read. Returns immediately with local value if present,
     * and in the background hydrates from remote.
     */
    async get(key, fallback = null) {
      const local = readLocal();
      if (local && Object.prototype.hasOwnProperty.call(local, key)) {
        return local[key];
      }

      // Background hydrate
      fetchRemote().then((remote) => {
        if (!remote) return;
        writeLocal(remote);
      });

      return fallback;
    },

    /**
     * Optimistic write:
     * - Updates localStorage synchronously
     * - Sends a patch to the API (KV/D1 sync is app responsibility)
     */
    set(key, value) {
      const current = readLocal() || {};
      const next = { ...current, [key]: value };
      writeLocal(next);
      void pushRemote({ [key]: value });
    },

    /**
     * Load all preferences for this namespace into localStorage.
     */
    async hydrate() {
      const local = readLocal();
      if (local) return local;

      const remote = await fetchRemote();
      if (remote) {
        writeLocal(remote);
        return remote;
      }

      return {};
    },
  };
}

