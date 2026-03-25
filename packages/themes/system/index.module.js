export default {
  id: "theme-system",
  name: "Stnd :: Theme :: System",
  description: "Registers the System theme.",
  meta: { type: "theme", themeId: "system", label: "System" },
  styles: ["./system.scss"],

  dependencies: ["@stnd/fonts/ibm-plex-mono", "@stnd/fonts/instrument-sans"]
};
