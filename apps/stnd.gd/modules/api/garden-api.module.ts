export default {
    id: "api",
    name: "API",
    routes: [
        { path: "/api/og.png", entrypoint: "routes/api/og.png.js" },
        {
            path: "/api/users/[id]/custom.css",
            entrypoint: "routes/api/users/[id]/custom.css.ts",
        },
        {
            path: "/api/publish/[slug]",
            entrypoint: "routes/api/publish/[slug].ts",
        },
    ],
};
