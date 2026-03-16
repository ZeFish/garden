export default {
    id: "theme-reflexion",
    name: "Stnd :: Theme :: Réflexion",
    description: "Registers the Réflexion theme.",
    meta: { type: "theme", themeId: "reflexion", label: "Réflexion" },
    styles: ["./reflexion.scss"],
    hooks: {
        "stnd:launcher:theme:register": "./register.js",
    },
    dependencies: [
        "@stnd/fonts/source-serif-4",
        "@stnd/fonts/inter",
        "@stnd/fonts/ibm-plex-mono",
    ],
};
