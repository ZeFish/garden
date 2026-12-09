/**
 * Registry of native apps that can link to a Standard Garden account via the
 * `/connect/[app]` browser flow. The callback is fixed per app here — never
 * taken from a caller-supplied query string — so a crafted link can't
 * redirect a freshly-minted key anywhere else.
 */
export const KNOWN_APPS: Record<string, { label: string; callback: string; loopback?: boolean }> = {
  reveal: { label: "Reveal", callback: "reveal://garden-callback" },
  obsidian: { label: "Obsidian", callback: "obsidian://standard-connect" },
  // The command-line tool listens on this machine only. Its callback is the
  // loopback address with a port the tool picks for each login (see
  // loopbackCallback), and it always sends a one-time state.
  garden: { label: "Garden CLI", callback: "http://127.0.0.1/callback", loopback: true },
};

/**
 * The callback for a loopback app: 127.0.0.1 only, the fixed path, and a port
 * the caller chose in the unprivileged range. Anything else is refused: the key
 * is handed to this machine's own listener and to nowhere else.
 */
export function loopbackCallback(rawPort: string | null | undefined): string | null {
  if (!rawPort || !/^\d{4,5}$/.test(rawPort)) return null;
  const port = Number(rawPort);
  if (port < 1024 || port > 65535) return null;
  return `http://127.0.0.1:${port}/callback`;
}

/**
 * Keys are per app AND per device, so connecting the iPhone never signs the
 * computer out (and the reverse). The device part is an opaque id the app made
 * up and keeps on that device; the label stored with the key is
 * `<app>` (older connections, one per app) or `<app>:<device>`.
 */
const DEVICE_ID = /^[A-Za-z0-9_-]{6,32}$/;

/** A device id from a query string, or "" when it isn't one we would accept. */
export function sanitizeDeviceId(raw: string | null | undefined): string {
  return raw && DEVICE_ID.test(raw) ? raw : "";
}

export function appKeyLabel(app: string, device?: string): string {
  return device ? `${app}:${device}` : app;
}

/** True only for a known app, optionally followed by `:<device>`. */
export function isValidAppKeyLabel(label: string): boolean {
  const [app, device, ...rest] = label.split(":");
  if (rest.length || !(app in KNOWN_APPS)) return false;
  return device === undefined || DEVICE_ID.test(device);
}

/** How many devices of one app may hold a key at once. */
export const MAX_KEYS_PER_APP = 10;
