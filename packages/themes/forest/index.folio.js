export default {
  id: "theme-forest",
  name: "Stnd :: Theme :: Forest",
  description: "Registers the Forest theme.",
  meta: { type: "theme", themeId: "forest", label: "Forest" },
  dependencies: [
    "@stnd/fonts/forrest",
    "@stnd/fonts/monaspace-xenon",
    "@stnd/fonts/national-park",
  ],
  styles: ["./forest.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
