export default {
    id: "theme-newspaper",
    name: "Theme: Newspaper",
    description: "Registers the Newspaper theme.",
    styles: ["./newspaper.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
