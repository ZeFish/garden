/**
 * CONTINUITY SPORE
 *
 * Page continuity tracking and restoration system.
 * Provides a /resume endpoint and automatic last-page tracking.
 *
 * Settings:
 * - continuity:last-page (cookie) - stores the last visited page path
 *
 * Features:
 * - Tracks last visited page automatically (client-side)
 * - Provides /resume endpoint to jump back to last page
 * - Can be removed without breaking the site
 */

export default {
  id: "continuity",
  name: "Page Continuity",
  description: "Page continuity tracking and restoration system.",

  // BUILD-TIME: Infrastructure
  // Add /resume endpoint
  routes: [
    {
      path: "/resume",
      entrypoint: "./resume.endpoint.js",
    },
  ],

  // Client-side tracking script
  scripts: ["./tracker.js"],

  // RUNTIME: Launcher integration (optional - for command palette)
  launcher: {
    label: "Resume Last Page",
    icon: "ph:arrow-u-up-left",
    trigger: (q) => q === "::resume" || /resume|continue|back/i.test(q),
    action: () => {
      window.location.href = "/resume";
    },
  },
};
