export default {
  id: "theme-swiss",
  name: "Stnd :: Theme :: Swiss",
  description: "A clean, grid-based theme inspired by Swiss design.",
  meta: { type: "theme", themeId: "swiss", label: "Swiss" },
  dependencies: [
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/inter",
    "@stnd/fonts/sohne",
    "@stnd/fonts/helvetica-mono",
  ],
  styles: ["./swiss.scss"],
};
