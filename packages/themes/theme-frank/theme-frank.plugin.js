export default {
    id: "theme-frank",
    name: "Theme: Frank",
    description: "Registers the Frank theme.",
    styles: ["./frank.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
