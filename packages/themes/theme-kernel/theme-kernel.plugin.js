export default {
    id: "theme-kernel",
    name: "Theme: Kernel",
    description: "Registers the Kernel theme.",
    dependencies: [
        "font-monolisa",
        "font-fraunces",
    ],
    styles: ["./kernel.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
