export default {
  id: "moderator",
  name: "Moderator Panel",
  description: "Internal tools for garden oversight",
  actions: "./actions.ts",
  hooks: {
    // The panel lives with the actions it calls; the launcher only opens it.
    "launcher:view": [
      {
        trigger: "::moderator",
        component: "./views/ModeratorView.svelte",
        meta: {
          title: "Moderator Panel",
          desc: "Garden oversight and moderation tools",
          icon: "admin",
          size: { width: "large", height: "large" },
          requireRole: ["moderator", "admin"],
          context: "garden",
        },
      },
    ],
  },
};
