export default {
    id: "cdn",
    name: "CDN",
    routes: [
        { path: "/cdn/[...path]", entrypoint: "routes/[...path].js" },
    ],
};
