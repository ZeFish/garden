export default {
  id: "theme-baroque",
  name: "Stnd :: Theme :: Baroque",
  description: "Registers the Baroque theme.",
  meta: { type: "theme", themeId: "baroque", label: "Baroque" },
  styles: ["./baroque.scss"],
  dependencies: [
    "@stnd/fonts/jimmy",
    "@stnd/fonts/brixton",
    "@stnd/fonts/monolisa",
    "@stnd/fonts/fraunces",
  ],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
