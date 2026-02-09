export default {
    id: "theme-claude",
    name: "Theme: Claude",
    description: "Registers the Claude theme.",
    styles: ["./claude.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
