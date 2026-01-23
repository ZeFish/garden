export default {
  id: "theme-humanist",
  name: "Theme: Humanist",
  description: "Registers the Humanist theme.",
  styles: ["./humanist.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
