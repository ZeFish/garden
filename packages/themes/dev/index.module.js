export default {
  id: "theme-dev",
  name: "Stnd :: Theme :: Dev",
  description: "Registers the Newspaper theme.",
  meta: { type: "theme", themeId: "dev", label: "Dev" },
  styles: ["./dev.scss"],

  dependencies: ["@stnd/fonts/inter", "@stnd/fonts/berkeley-mono", "@stnd/fonts/monolisa"]
};
