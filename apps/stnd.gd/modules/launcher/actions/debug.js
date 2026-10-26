/**
 * Debug actions bundle for Launcher
 * Provides debug toggles as spore-owned actions.
 */

import { isDebugLayerOn, setDebugLayer } from "@stnd/workshop/debug";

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
      setDebugLayer(!isDebugLayerOn());
    },
  },
];

export default debugActions;
