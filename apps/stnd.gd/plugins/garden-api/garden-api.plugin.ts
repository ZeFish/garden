export default {
    id: "garden-api",
    name: "Garden API",
    routes: [
        { path: "/api/og.png", entrypoint: "routes/api/og.png.js" },
        {
            path: "/api/users/[id]/custom.css",
            entrypoint: "routes/api/users/[id]/custom.css.ts",
        },
    ],
};
