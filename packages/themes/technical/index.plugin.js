export default {
  id: "theme-technical",
  name: "Theme: Technical",
  description: "Registers the Technical theme.",
  styles: ["./technical.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
