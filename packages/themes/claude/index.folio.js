export default {
  id: "theme-claude",
  name: "Stnd :: Theme :: Claude",
  description: "Registers the Claude theme.",
  meta: { type: "theme", themeId: "claude", label: "Claude" },
  styles: ["./claude.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
