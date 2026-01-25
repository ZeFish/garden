export default {
  id: "theme-occult",
  name: "Theme: Occult",
  description: "Registers the Occult theme.",
  styles: ["./occult.scss"],
  dependencies: [
    "@stnd/fonts/font-tc-jimmy-serif-pro",
    "@stnd/fonts/font-brixton-tc",
    "@stnd/fonts/font-monaspace",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
