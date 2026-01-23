export default {
  id: "theme-academic",
  name: "Theme: Academic",
  description: "Registers the Academic theme.",
  styles: ["./academic.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
