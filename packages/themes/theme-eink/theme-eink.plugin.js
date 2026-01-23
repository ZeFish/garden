export default {
  id: "theme-eink",
  name: "Theme: E-Ink",
  description: "Registers the E-Ink theme.",
  styles: ["./eink.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
