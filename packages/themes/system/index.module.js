export default {
  id: "theme-system",
  name: "Stnd :: Theme :: System",
  description: "Uses the operating system",
  meta: { type: "theme", themeId: "system", label: "System" },
  styles: ["./system.scss"],

  dependencies: [
    "@stnd/fonts/ibm-plex",
    "@stnd/fonts/instrument-sans",
    "@stnd/fonts/kalice"
  ],
};
