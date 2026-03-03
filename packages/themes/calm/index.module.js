export default {
    id: "theme-calm",
    name: "Stnd :: Theme :: Calm",
    description: "A low-stimulus theme designed for neurodivergent learners, utilizing muted colors, soft rounded corners, and reduced contrast.",
    meta: { type: "theme", themeId: "calm", label: "Calme (Anti-Surcharge)" },
    dependencies: [
        "@stnd/fonts/oktah",
        "@stnd/fonts/quicksand",
    ],
    styles: ["./calm.scss"],
    hooks: {
        "stnd:launcher:theme:register": "./register.js",
    },
};
