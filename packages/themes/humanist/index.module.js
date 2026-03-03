export default {
  id: "theme-humanist",
  name: "Stnd :: Theme :: Humanist",
  description: "Registers the Humanist theme.",
  meta: { type: "theme", themeId: "humanist", label: "Humanist" },
  styles: ["./humanist.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/inter", "@stnd/fonts/instrument-sans"]
};
