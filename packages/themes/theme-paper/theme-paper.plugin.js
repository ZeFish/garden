export default {
    id: "theme-paper",
    name: "Theme: Paper",
    description: "Registers the Paper theme.",
    dependencies: [
        "font-futura-now",
        "font-courier-prime",
        "font-monosten",
        "font-ibm-plex-mono",
    ],
    styles: ["./paper.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
