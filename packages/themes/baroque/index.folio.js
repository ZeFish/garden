export default {
  id: "theme-baroque",
  name: "Theme: Baroque",
  description: "Registers the Baroque theme.",
  styles: ["./baroque.scss"],
  dependencies: [
    "@stnd/fonts/tc-jimmy-serif-pro",
    "@stnd/fonts/brixton-tc",
    "@stnd/fonts/monolisa",
    "@stnd/fonts/fraunces",
  ],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
