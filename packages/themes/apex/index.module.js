export default {
  id: "theme-apex",
  name: "Stnd :: Theme :: Apex",
  description: "Registers the Apex theme.",
  meta: { type: "theme", themeId: "apex", label: "Apex" },
  styles: ["./apex.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
  dependencies: ["@stnd/fonts/herbus", "@stnd/fonts/monolisa"],
};
