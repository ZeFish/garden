/**
 * The Workshop's persistence, in two namespaced records instead of a dozen loose keys:
 *
 *  - session (sessionStorage `stnd:workshop`): what should survive navigation within a
 *    tab — panel state, pin, scheme, theme, overrides, toggles.
 *  - prefs (localStorage `stnd:workshop:prefs`): what should survive the tab — the
 *    active tab.
 *
 * Storage can be blocked (private mode, SSR): every read falls back to `{}` and every
 * write is best-effort.
 */

const SESSION_KEY = "stnd:workshop";
const PREFS_KEY = "stnd:workshop:prefs";

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key) || "{}") ?? {};
  } catch {
    return {};
  }
}

function write(storage, key, record) {
  try {
    storage.setItem(key, JSON.stringify(record));
  } catch {}
  return record;
}

export const readSession = () => (typeof sessionStorage === "undefined" ? {} : read(sessionStorage, SESSION_KEY));

/** Merge `patch` into the session record; a `undefined` value removes the key. */
export function updateSession(patch) {
  if (typeof sessionStorage === "undefined") return {};
  const next = { ...readSession(), ...patch };
  for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
  return write(sessionStorage, SESSION_KEY, next);
}

export function clearSession() {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

/** Was the panel left open on the previous page? (The launcher asks this on load.) */
export const wasPanelOpen = () => readSession().panel === "open";

export const readPrefs = () => (typeof localStorage === "undefined" ? {} : read(localStorage, PREFS_KEY));

export function updatePrefs(patch) {
  if (typeof localStorage === "undefined") return {};
  return write(localStorage, PREFS_KEY, { ...readPrefs(), ...patch });
}
