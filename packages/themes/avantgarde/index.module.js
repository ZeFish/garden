export default {
  id: "theme-avantgarde",
  name: "Stnd :: Theme :: Avant-Garde",
  description: "Registers the Avant-Garde theme.",
  meta: { type: "theme", themeId: "avantgarde", label: "Avant-Garde" },
  styles: ["./avantgarde.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
  dependencies: ["@stnd/fonts/avant-garde-pro", "@stnd/fonts/sohne"],
};
