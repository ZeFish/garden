export default {
  id: "theme-venetian",
  name: "Stnd :: Theme :: Venetian",
  description: "Registers the Venetian theme.",
  meta: { type: "theme", themeId: "venetian", label: "Venetian" },
  styles: ["./venetian.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
