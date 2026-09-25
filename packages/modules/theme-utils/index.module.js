/**
 * Theme Utils Module
 * Global theme switcher for managing data-theme attribute across the site.
 *
 * Auto-initializes on page load. No manual setup needed.
 *
 * Usage — just add buttons anywhere:
 *   <button data-theme="documentation">Switch to Documentation</button>
 */

export default {
  id: "stnd-theme-utils",
  name: "Stnd :: Theme Utils",
  description: "Global theme switcher — apply themes via data-theme buttons",

  scripts: [
    {
      src: "./client.js",
      init: "initThemeSwitcher",
    },
  ],

  metadata: {
    version: "0.1.0",
    tags: ["theme", "switcher", "css"],
  },
};
