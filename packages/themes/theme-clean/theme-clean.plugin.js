export default {
    id: "theme-clean",
    name: "Theme: Clean",
    description: "Registers the Clean theme.",
    dependencies: [
        "font-kalice",
        "font-cargo-diatype",
        "font-calsans",
    ],
    styles: ["./clean.scss"],
    hooks: {
        "app:theme:register": "./register.js",
    },
};
