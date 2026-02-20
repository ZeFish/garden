export default {
  id: "theme-eink",
  name: "Stnd :: Theme :: E-Ink",
  description: "Registers the E-Ink theme.",
  meta: { type: "theme", themeId: "eink", label: "E-Ink" },
  styles: ["./eink.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
