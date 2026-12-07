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

  hooks: {
    "stnd:base": ["./Confetti.astro"],
  },
};
