
export default {
    id: "maintenance",
    name: "Mode Maintenance",
    description: "Affiche une page de construction et restreint l'accès au site.",
    routes: [
        {
            path: "/maintenance",
            entrypoint: "./routes/index.astro"
        }
    ],
    middleware: [
        "./middleware.js"
    ]
}
