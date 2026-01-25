export default {
  id: "theme-chalky",
  name: "Theme: Chalky",
  description: "Registers the Chalky theme.",
  styles: ["./chalky.scss"],
  dependencies: [
    "@stnd/fonts/font-tc-jimmy-serif-pro",
    "@stnd/fonts/font-brixton-tc",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
