export default {
  id: "theme-editorial",
  name: "Stnd :: Theme :: Editorial",
  description: "Registers the Editorial theme.",
  meta: { type: "theme", themeId: "editorial", label: "Editorial" },
  styles: ["./editorial.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/instrument-sans"]
};
