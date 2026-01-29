export default {
  id: "theme-clean",
  name: "Theme: Clean",
  description: "Registers the Clean theme.",
  dependencies: [
    "@stnd/fonts/font-kalice",
    "@stnd/fonts/font-cargo-diatype",
    "@stnd/fonts/font-calsans",
  ],
  styles: ["./clean.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
