export default {
  id: "theme-adrien",
  name: "Stnd :: Theme :: Adrien",
  description: "Registers the Adrien theme.",
  meta: { type: "theme", themeId: "adrien", label: "Adrien" },
  styles: ["./adrien.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/quicksand"]
};
