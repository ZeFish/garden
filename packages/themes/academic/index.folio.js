export default {
  id: "theme-academic",
  name: "Stnd :: Theme :: Academic",
  description: "Registers the Academic theme.",
  meta: { type: "theme", themeId: "academic", label: "Academic" },
  styles: ["./academic.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
