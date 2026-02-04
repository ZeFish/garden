/**
 * RAW VIEW SPORE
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
  id: "press-raw",
  name: "Press Raw View",
  description: "Provides raw markdown viewing functionality for browser access.",

  // ROUTES: Inject dedicated endpoint for raw HTML
  routes: [{ path: "/[...slug]/raw", entrypoint: "./routes/View.astro" }],

  // RUNTIME: Launcher integration
  launcher: {
    label: "View Raw Source",
    icon: "ph:code",
    trigger: (q) => q === "::raw" || q === "::source",
    action: () => {
      const currentPath = window.location.pathname.replace(/\/$/, "");
      if (!currentPath.endsWith("/raw")) {
        window.location.href = currentPath + "/raw";
      }
    },
  },
};
