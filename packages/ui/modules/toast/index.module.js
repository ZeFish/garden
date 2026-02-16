/**
 * @stnd/ui/modules/toast
 *
 * Global notification system. Provides `window.toast(message, type)` on every page.
 * Registered as a Gold Standard module — every @stnd site ships with this.
 *
 * Zone: stnd:base (static Astro SSR, no hydration needed)
 */
export default {
  id: "stnd-toast",
  name: "Toast Notifications",
  description: "Zero-dependency global notification system.",

  hooks: {
    "stnd:base": ["../../Toast.astro"],
  },
};
