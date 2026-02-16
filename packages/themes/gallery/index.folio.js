export default {
  id: "theme-gallery",
  name: "Stnd :: Theme :: Gallery",
  description: "Registers the Gallery theme.",
  meta: { type: "theme", themeId: "gallery", label: "Gallery" },
  styles: ["./gallery.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
