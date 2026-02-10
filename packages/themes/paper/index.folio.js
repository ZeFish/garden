export default {
  id: "theme-paper",
  name: "Theme: Paper",
  description: "Registers the Paper theme.",
  dependencies: [
    "@stnd/fonts/futura-now",
    "@stnd/fonts/courier-prime",
    "@stnd/fonts/monosten",
    "@stnd/fonts/ibm-plex-mono",
  ],
  styles: ["./paper.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
