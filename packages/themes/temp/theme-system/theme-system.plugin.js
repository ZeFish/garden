export default {
    id: "theme-system",
    name: "Theme: System",
    description: "Registers the System theme.",
    styles: ["./system.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
