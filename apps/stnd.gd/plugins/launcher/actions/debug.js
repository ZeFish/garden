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
    },
    action: () => {
      const html = document.documentElement;
      html.classList.toggle("standard-debug");
    },
  },
];

export default debugActions;
