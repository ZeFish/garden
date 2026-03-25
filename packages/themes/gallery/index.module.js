export default {
  id: "theme-gallery",
  name: "Stnd :: Theme :: Gallery",
  description: "Registers the Gallery theme.",
  meta: { type: "theme", themeId: "gallery", label: "Gallery" },
  styles: ["./gallery.scss"],

  dependencies: ["@stnd/fonts/cargo-diatype"]
};
