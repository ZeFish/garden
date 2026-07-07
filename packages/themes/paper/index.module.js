export default {
  id: "theme-paper",
  name: "Stnd :: Theme :: Paper",
  description: "A light theme with paper-like texture and typography.",
  meta: { type: "theme", themeId: "paper", label: "Paper" },
  dependencies: [
    "@stnd/fonts/futura-now",
    "@stnd/fonts/courier-prime",
    "@stnd/fonts/monosten",
    "@stnd/fonts/ibm-plex",
  ],
  styles: ["./paper.scss"],
};
