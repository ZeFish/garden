export default {
  id: "theme-international",
  name: "Stnd :: Theme :: International",
  description: "Registers the International theme.",
  meta: { type: "theme", themeId: "international", label: "International" },
  styles: ["./international.scss"],
  dependencies: ["@stnd/fonts/cargo-diatype"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
