/**
 * CONTINUITY MODULE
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

  // RUNTIME: Launcher command. The engine reads hooks (→ virtual:stnd/components),
  // not a top-level `launcher:` key; the command lives in an action-file bundle.
  hooks: {
    "launcher:action": [
      { action: "./actions/resume.js", meta: { label: "Continuity" } },
    ],
  },
};
