export default {
  id: "theme-gallery",
  name: "Theme: Gallery",
  description: "Registers the Gallery theme.",
  styles: ["./gallery.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
