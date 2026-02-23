export default {
  id: "theme-chalky",
  name: "Stnd :: Theme :: Chalky",
  description: "Registers the Chalky theme.",
  meta: { type: "theme", themeId: "chalky", label: "Chalky" },
  styles: ["./chalky.scss"],
  dependencies: ["@stnd/fonts/tc-jimmy-serif-pro", "@stnd/fonts/brixton-tc"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
