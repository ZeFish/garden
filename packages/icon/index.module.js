/**
 * @stnd/icon — Core module
 *
 * Registers the icon and Lottie asset delivery integration as a proper
 * Standard Garden module. This replaces the hardcoded registration in
 * @stnd/core standard.js.
 *
 * The `integrations` factory is called after all module configs are merged,
 * so `config.icon` includes all token contributions from other modules.
 *
 * Usage: add "@stnd/icon/module" to your moduleLoad array, or rely on it
 * being included in the Gold Standard modules by default.
 */

import iconAssets from "./integration.js";

export default {
  id: "stnd-icon",
  name: "Stnd :: Icon",
  description: "Icon and Lottie asset delivery integration.",

  // Factory function: receives the fully merged finalConfig after all
  // module contributions (icon tokens, etc.) have been resolved.
  integrations: (config) => [iconAssets(config?.icon)],
};
