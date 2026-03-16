export default {
    id: "theme-mariage",
    name: "Stnd :: Theme :: Mariage",
    description: "Registers the Mariage theme.",
    meta: { type: "theme", themeId: "mariage", label: "Mariage" },
    styles: ["./mariage.scss"],
    hooks: {
        "stnd:launcher:theme:register": "./register.js",
    },
    dependencies: ["@stnd/fonts/kalice", "@stnd/fonts/instrument-sans"],
};
