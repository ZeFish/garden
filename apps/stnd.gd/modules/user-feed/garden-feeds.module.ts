export default {
    id: "user-feed",
    name: "User Feeds",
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
