export default {
  id: "theme-clean",
  name: "Stnd :: Theme :: Clean",
  description: "Registers the Clean theme.",
  meta: { type: "theme", themeId: "clean", label: "Clean" },
  dependencies: [
    "@stnd/fonts/kalice",
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/calsans",
  ],
  styles: ["./clean.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
