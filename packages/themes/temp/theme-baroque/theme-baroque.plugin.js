export default {
  id: "theme-baroque",
  name: "Theme: Baroque",
  description: "Registers the Baroque theme.",
  styles: ["./baroque.scss"],
  dependencies: [
    "@stnd/fonts/font-tc-jimmy-serif-pro",
    "@stnd/fonts/font-brixton-tc",
    "@stnd/fonts/font-monolisa",
    "@stnd/fonts/font-fraunces",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
