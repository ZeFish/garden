export default {
  id: "theme-botanist",
  name: "Stnd :: Theme :: Botanist",
  description: "Registers the Botanist theme.",
  meta: { type: "theme", themeId: "botanist", label: "Botanist" },
  styles: ["./botanist.scss"],
  dependencies: ["@stnd/fonts/tc-jimmy-serif-pro", "@stnd/fonts/brixton-tc"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
