export default {
  id: "theme-forest",
  name: "Theme: Forest",
  description: "Registers the Forest theme.",
  dependencies: [
    "@stnd/fonts/forrest",
    "@stnd/fonts/monaspace",
    "@stnd/fonts/national-park",
  ],
  styles: ["./forest.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
