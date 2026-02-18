/**
 * Toast Module Manifest
 *
 * Global notification system. Provides `window.toast(message, type)` on every page.
 * Registered as a Gold Standard module — every @stnd site ships with this.
 *
 * Zone: stnd:base (static Astro SSR, no hydration needed)
 */
export default {
  id: "stnd-toast",
  name: "Stnd :: Toast",
  description: "Zero-dependency global notification system.",

  hooks: {
    "stnd:base": ["@stnd/ui/Toast.astro"],
  },
};
