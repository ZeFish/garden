export default {
  id: "theme-technical",
  name: "Stnd :: Theme :: Technical",
  description: "Registers the Technical theme.",
  meta: { type: "theme", themeId: "technical", label: "Technical" },
  styles: ["./technical.scss"],
  dependencies: ["@stnd/fonts/berkeley-mono"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
