export default {
  id: "theme-reveal",
  name: "Stnd :: Theme :: Reveal",
  description: "Registers the Reveal theme.",
  meta: { type: "theme", themeId: "reveal", label: "Reveal" },
  styles: ["./reveal.scss"],
  dependencies: [
    "@stnd/fonts/din-condensed",
    "@stnd/fonts/inter",
    "@stnd/fonts/ibm-plex"
  ],
};
