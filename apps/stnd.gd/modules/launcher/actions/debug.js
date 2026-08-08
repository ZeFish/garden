/**
 * Debug actions bundle for Launcher
 * Provides debug toggles as spore-owned actions.
 */

const debugActions = [
  {
    trigger: "::debug",
    meta: {
      title: "Toggle Debug Mode",
      desc: "Enable/disable debug overlays and logging",
      icon: "ph:bug",
      context: "garden",
    },
    action: () => {
      const html = document.documentElement;
      html.classList.toggle("stnd-debug");
    },
  },
];

export default debugActions;
