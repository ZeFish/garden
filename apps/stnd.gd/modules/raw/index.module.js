/**
 * RAW VIEW MODULE
 *
 * Provides raw markdown viewing functionality for browser access.
 *
 * Supported Formats:
 * - /raw routes: /@username/slug/raw, /a/slug/raw, /slug/raw
 *
 * Features:
 * - Returns a minimal HTML shell (text/html) around the raw content
 * - Respects note permissions (public/unlisted/private)
 * - Proper cache headers for performance
 * - Launcher command ::raw for quick access
 *
 * Implementation:
 * - Injects Astro route via roots.routes (/raw only)
 * - All raw export logic is in the spore layer, not core
 */

export default {
  id: "raw",
  name: "Raw View",
  description:
    "Provides raw markdown viewing functionality for browser access.",

  // ROUTES: Inject dedicated endpoint for raw HTML
  routes: [{ path: "/[...slug]/raw", entrypoint: "./routes/raw.astro" }],

  // RUNTIME: Launcher integration. The engine only reads `hooks` (→
  // virtual:stnd/components) — a top-level `launcher:` key is never collected.
  // Commands live in an action file (default-exported bundle); `action` must be
  // a file path the loader imports, not an inline function.
  hooks: {
    "launcher:action": [{ action: "./actions/raw.js", meta: { label: "Raw" } }],
  },
};
