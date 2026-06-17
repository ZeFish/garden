export default {
  id: "theme-occult",
  name: "Stnd :: Theme :: Occult",
  description: "Registers the Occult theme.",
  meta: { type: "theme", themeId: "occult", label: "Occult" },
  styles: ["./occult.scss"],
  dependencies: [
    "@stnd/fonts/fern",
    "@stnd/fonts/monaspace-xenon"
  ],
};
