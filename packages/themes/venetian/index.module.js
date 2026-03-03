export default {
  id: "theme-venetian",
  name: "Stnd :: Theme :: Venetian",
  description: "Registers the Venetian theme.",
  meta: { type: "theme", themeId: "venetian", label: "Venetian" },
  styles: ["./venetian.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/eb-garamond"]
};
