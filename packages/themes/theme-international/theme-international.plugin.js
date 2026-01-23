export default {
  id: "theme-international",
  name: "Theme: International",
  description: "Registers the International theme.",
  styles: ["./international.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
