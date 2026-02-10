export default {
    id: "writer",
    name: "Writer",
    aliases: {
        "@writer": ".",
    },
    routes: [
        {
            path: "/writer/[...slug]",
            entrypoint: "routes/[...slug].astro",
        },
    ],
};
