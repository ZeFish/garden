export default {
  id: "theme-international",
  name: "Theme: International",
  description: "Registers the International theme.",
  styles: ["./international.scss"],
  dependencies: ["@stnd/fonts/cargo-diatype"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
