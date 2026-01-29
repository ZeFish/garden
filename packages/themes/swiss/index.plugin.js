export default {
    id: "theme-swiss",
    name: "Theme: Swiss",
    description: "Registers the Swiss theme.",
    dependencies: [
        "font-cargo-diatype",
        "font-inter",
        "font-sohne",
        "font-helvetica-mono",
    ],
    styles: ["./swiss.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
