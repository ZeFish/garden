export default {
    id: "garden-feeds",
    name: "Garden Feeds",
    routes: [
        {
            path: "/feed/@[username]",
            entrypoint: "routes/feed/@[username].xml.js",
        },
        {
            path: "/feed/@[username].xml",
            entrypoint: "routes/feed/@[username].xml.js",
        },
    ],
};
