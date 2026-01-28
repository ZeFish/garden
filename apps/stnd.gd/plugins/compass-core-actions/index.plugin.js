/**
 * Launcher Core Actions Plugin
 *
 * Moves legacy Launcher action modules into the plugin system.
 * Each entry registers a bundle of actions via "launcher:action".
 */
export default {
  id: "launcher-core-actions",
  name: "Launcher Core Actions",
  description: "Core action modules for the Launcher command palette.",
  extensions: {
    "launcher:action": [
      {
        action: "./actions/navigation.js",
        meta: { label: "Navigation" },
      },
      // Theme actions are now provided by individual theme spores (e.g., theme-humanist)
      // Centralized themes bundle removed.
      {
        action: "./actions/colormodes.js",
        meta: { label: "Color Modes" },
      },
      {
        action: "./actions/languages.js",
        meta: { label: "Languages" },
      },
      {
        action: "./actions/editor.js",
        meta: { label: "Editor" },
      },
      {
        action: "./actions/notes.js",
        meta: { label: "Notes" },
      },
      {
        action: "./actions/system.js",
        meta: { label: "System" },
      },
      {
        action: "./actions/debug.js",
        meta: { label: "Debug" },
      },
      {
        action: "./actions/sharing.js",
        meta: { label: "Sharing" },
      },
    ],
  },
};
