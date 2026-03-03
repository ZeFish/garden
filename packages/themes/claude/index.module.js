export default {
  id: "theme-claude",
  name: "Stnd :: Theme :: Claude",
  description: "Registers the Claude theme.",
  meta: { type: "theme", themeId: "claude", label: "Claude" },
  styles: ["./claude.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/monolisa"]
};
