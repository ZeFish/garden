export default {
  id: "theme-frank",
  name: "Stnd :: Theme :: Frank",
  description: "Registers the Frank theme.",
  meta: { type: "theme", themeId: "frank", label: "Frank" },
  styles: ["./frank.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
