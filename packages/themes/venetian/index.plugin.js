export default {
    id: "theme-venetian",
    name: "Theme: Venetian",
    description: "Registers the Venetian theme.",
    styles: ["./venetian.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
