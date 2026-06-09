export default {
  id: "theme-adrien",
  name: "Stnd :: Theme :: Adrien",
  description: "Registers the Adrien theme.",
  meta: { type: "theme", themeId: "adrien", label: "Adrien" },
  styles: ["./adrien.scss"],

  dependencies: [
    "@stnd/fonts/quicksand",
    "@stnd/fonts/oktah",
    "@stnd/fonts/hello-headline",
    "@stnd/fonts/heyam",
  ]
};
