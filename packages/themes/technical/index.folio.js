export default {
  id: "theme-technical",
  name: "Theme: Technical",
  description: "Registers the Technical theme.",
  styles: ["./technical.scss"],
  dependencies: ["@stnd/fonts/berkeley-mono"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
