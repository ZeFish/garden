export default {
  id: "theme-clean",
  name: "Theme: Clean",
  description: "Registers the Clean theme.",
  dependencies: [
    "@stnd/fonts/kalice",
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/calsans",
  ],
  styles: ["./clean.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
