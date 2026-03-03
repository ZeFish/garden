export default {
  id: "theme-frank",
  name: "Stnd :: Theme :: Frank",
  description: "Registers the Frank theme.",
  meta: { type: "theme", themeId: "frank", label: "Frank" },
  styles: ["./frank.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },

  dependencies: ["@stnd/fonts/inter"]
};
