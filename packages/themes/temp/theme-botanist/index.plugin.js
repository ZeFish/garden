export default {
  id: "theme-botanist",
  name: "Theme: Botanist",
  description: "Registers the Botanist theme.",
  styles: ["./botanist.scss"],
  dependencies: [
    "@stnd/fonts/font-tc-jimmy-serif-pro",
    "@stnd/fonts/font-brixton-tc",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
