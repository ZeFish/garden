export default {
    id: "manual",
    name: "Manual",
    routes: [
        { path: "/manual", entrypoint: "routes/index.astro" },
        { path: "/manual/[...slug]", entrypoint: "routes/[...slug].astro" },
    ],
};
