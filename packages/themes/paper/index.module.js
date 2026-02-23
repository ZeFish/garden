export default {
  id: "theme-paper",
  name: "Stnd :: Theme :: Paper",
  description: "Registers the Paper theme.",
  meta: { type: "theme", themeId: "paper", label: "Paper" },
  dependencies: [
    "@stnd/fonts/futura-now",
    "@stnd/fonts/courier-prime",
    "@stnd/fonts/monosten",
    "@stnd/fonts/ibm-plex-mono",
  ],
  styles: ["./paper.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
