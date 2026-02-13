export default {
  id: "theme-occult",
  name: "Theme: Occult",
  description: "Registers the Occult theme.",
  styles: ["./occult.scss"],
  dependencies: [
    "@stnd/fonts/tc-jimmy-serif-pro",
    "@stnd/fonts/brixton-tc",
    "@stnd/fonts/monaspace",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
