/**
 * 🎉 Confetti - Page Load Celebration
 *
 * Adds a fun confetti explosion on page load.
 * Registered as a Gold Standard module — every @stnd site ships with this.
 *
 * Zone: stnd:base (static Astro SSR, no hydration needed)
 */
export default {
  id: "stnd-confetti",
  name: "Stnd :: Confetti",
  description: "A fun confetti explosion on page load.",
  environment: ["dev"],

  scripts: [
    "https://cdn.jsdelivr.net/npm/canvas-confetti@1.6.0/dist/confetti.browser.min.js",
  ],

  hooks: {
    "stnd:base": ["./Confetti.astro"],
  },
};
