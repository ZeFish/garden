export default {
  id: "theme-swiss",
  name: "Stnd :: Theme :: Swiss",
  description: "Registers the Swiss theme.",
  meta: { type: "theme", themeId: "swiss", label: "Swiss" },
  dependencies: [
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/inter",
    "@stnd/fonts/sohne",
    "@stnd/fonts/helvetica-mono",
  ],
  styles: ["./swiss.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
