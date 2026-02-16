/**
 * @stnd/launcher Module Manifest
 *
 * Provides the core launcher engine and UI hooks.
 * Registers the Launcher UI in the stnd:client hook zone so it
 * auto-injects into every page via <Hook zone="stnd:client" />.
 *
 * Runtime API (initLauncher, configureLauncher, launcherToggle, etc.)
 * should be imported from "@stnd/launcher/launcher" — not from this file.
 */

export default {
  id: "stnd::launcher",
  name: "Stnd :: Launcher",
  description: "Universal Command Palette Engine",

  hooks: {
    // Inject the Launcher UI into the hydrated system layer.
    // Zero props required — the component self-boots from engine state.
    // Apps configure it via configureLauncher() in their boot script.
    "stnd:client": [
      {
        ui: "./Launcher.svelte",
        meta: {
          "client:load": true,
        },
      },
    ],

    // Core actions available in every app
    "launcher:action": [
      {
        action: "./actions/navigation.js",
        meta: { label: "Core Navigation" },
      },
    ],
  },
};
