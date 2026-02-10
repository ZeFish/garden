export default {
  id: "theme-kernel",
  name: "Theme: Kernel",
  description: "Registers the Kernel theme.",
  dependencies: ["@stnd/fonts/monolisa", "@stnd/fonts/fraunces"],
  styles: ["./kernel.scss"],
  hooks: {
    "app:theme:register": "./register.js",
  },
};
