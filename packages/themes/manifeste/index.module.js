export default {
  id: "theme-manifeste",
  name: "Stnd :: Theme :: Manifeste",
  description: "Registers the Manifeste theme.",
  meta: { type: "theme", themeId: "manifeste", label: "Manifeste" },
  styles: ["./manifeste.scss"],
  dependencies: [
    "@stnd/fonts/tiempos-headline",
    "@stnd/fonts/joly",
    "@stnd/fonts/futura-now",
    "@stnd/fonts/sohne",
  ],
};
