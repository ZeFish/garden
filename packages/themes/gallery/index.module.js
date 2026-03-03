export default {
  id: "theme-gallery",
  name: "Stnd :: Theme :: Gallery",
  description: "Registers the Gallery theme.",
  meta: { type: "theme", themeId: "gallery", label: "Gallery" },
  styles: ["./gallery.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/cargo-diatype"]
};
