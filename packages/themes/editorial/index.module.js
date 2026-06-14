export default {
  id: "theme-editorial",
  name: "Stnd :: Theme :: Editorial",
  description: "Registers the Editorial theme.",
  meta: { type: "theme", themeId: "editorial", label: "Editorial" },
  styles: ["./editorial.scss"],

  dependencies: [
    "@stnd/fonts/tiempos-headline",
    "@stnd/fonts/literata",
    "@stnd/fonts/instrument-sans",
  ]
};
