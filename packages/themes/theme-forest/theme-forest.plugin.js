export default {
    id: "theme-forest",
    name: "Theme: Forest",
    description: "Registers the Forest theme.",
    dependencies: [
        "font-forrest",
        "font-monaspace",
        "font-national-park",
    ],
    styles: ["./forest.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
