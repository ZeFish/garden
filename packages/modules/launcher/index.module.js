/**
 * Launcher Module Manifest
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
  dependencies: ["@stnd/modules/keyboard", "@stnd/icon/module"],

  hooks: {
    "stnd:client": [
      {
        ui: "@stnd/launcher/Launcher.svelte",
        meta: {
          "client:load": true,
          scope: "launcher",
        },
      },
    ],
  },
};
