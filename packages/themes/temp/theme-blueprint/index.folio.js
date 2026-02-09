export default {
  id: "theme-blueprint",
  name: "Theme: Blueprint",
  description: "Registers the Blueprint theme.",
  styles: ["./blueprint.scss"],
  dependencies: ["@stnd/fonts/font-monolisa"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
