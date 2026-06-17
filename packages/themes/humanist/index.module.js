export default {
  id: "theme-humanist",
  name: "Stnd :: Theme :: Humanist",
  description: "Registers the Humanist theme.",
  meta: { type: "theme", themeId: "humanist", label: "Humanist" },
  styles: ["./humanist.scss"],

  dependencies: [
    "@stnd/fonts/inter",
    "@stnd/fonts/instrument-sans",
    "@stnd/fonts/kalice",
    "@stnd/fonts/newsreader"
  ],
};
