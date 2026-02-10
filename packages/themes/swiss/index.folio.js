export default {
  id: "theme-swiss",
  name: "Theme: Swiss",
  description: "Registers the Swiss theme.",
  dependencies: [
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/inter",
    "@stnd/fonts/sohne",
    "@stnd/fonts/helvetica-mono",
  ],
  styles: ["./swiss.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
