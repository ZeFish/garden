export default {
  id: "theme-blueprint",
  name: "Stnd :: Theme :: Blueprint",
  description: "Registers the Blueprint theme.",
  meta: { type: "theme", themeId: "blueprint", label: "Blueprint" },
  styles: ["./blueprint.scss"],
  dependencies: ["@stnd/fonts/monolisa"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
