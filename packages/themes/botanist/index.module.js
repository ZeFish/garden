export default {
  id: "theme-botanist",
  name: "Stnd :: Theme :: Botanist",
  description: "Registers the Botanist theme.",
  meta: { type: "theme", themeId: "botanist", label: "Botanist" },
  styles: ["./botanist.scss"],
  dependencies: ["@stnd/fonts/jimmy", "@stnd/fonts/brixton"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
