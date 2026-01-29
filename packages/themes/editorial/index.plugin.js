export default {
  id: "theme-editorial",
  name: "Theme: Editorial",
  description: "Registers the Editorial theme.",
  styles: ["./editorial.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
