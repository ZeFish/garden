export default {
  id: "theme-kernel",
  name: "Stnd :: Theme :: Kernel",
  description: "Registers the Kernel theme.",
  meta: { type: "theme", themeId: "kernel", label: "Kernel" },
  dependencies: ["@stnd/fonts/monolisa", "@stnd/fonts/fraunces"],
  styles: ["./kernel.scss"],
  hooks: {
    "stnd:launcher:theme:register": "./register.js",
  },
};
