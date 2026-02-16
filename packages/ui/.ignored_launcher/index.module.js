/**
 * @stnd/ui/launcher Module Manifest
 *
 * Provides the core launcher engine and UI hooks.
 *
 * NOTE: This manifest also re-exports the runtime API from `./launcher`
 * so consumers that import the package manifest (e.g. `@stnd/ui/launcher`)
 * can access runtime helpers like `initLauncher`, `launcherToggle`, etc.
 */

import * as runtime from "./launcher";

/* Re-export commonly used runtime API so existing imports like:
   import { initLauncher, launcherToggle } from "@stnd/ui/launcher";
   continue to work when the app resolves this module manifest.
*/
export const initLauncher = runtime.initLauncher;
export const launcherToggle = runtime.launcherToggle;
export const launcherView = runtime.launcherView;
export const openLauncher = runtime.openLauncher;
export const register = runtime.register;
export const setSize = runtime.setSize;
export const palette = runtime.palette;
export const registry = runtime.registry;
export const activeView = runtime.activeView;
export const execute = runtime.execute;
export const getPageState = runtime.getPageState;
export const search = runtime.search;
export const computeMatches = runtime.computeMatches;
export const bootLauncher = runtime.bootLauncher;
export const launcherClose = runtime.launcherClose;
export const windowSize = runtime.windowSize;

// Preserve the manifest default export for module discovery
export default {
  id: "launcher",
  name: "Launcher",
  description: "Standard Garden Universal Launcher Engine",

  // Register the core views and actions
  hooks: {
    "launcher:action": [
      {
        action: "./actions/navigation.js",
        meta: { label: "Core Navigation" },
      },
    ],
  },

  // Export the UI component for apps to import
  // (Optional: we could also inject it automatically into a hook zone if we had a "body:end" hook)
  components: {
    // If we want to allow other modules to inject into the launcher itself
    // "launcher:overlay": [ ... ]
  },
};
