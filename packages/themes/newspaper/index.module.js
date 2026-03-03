export default {
  id: "theme-newspaper",
  name: "Stnd :: Theme :: Newspaper",
  description: "Registers the Newspaper theme.",
  meta: { type: "theme", themeId: "newspaper", label: "Newspaper" },
  styles: ["./newspaper.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/monolisa"]
};
