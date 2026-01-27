export default {
    id: "garden-pages",
    name: "Core Pages",
    routes: [
        { path: "/@[username]", entrypoint: "routes/@[username].astro" },
        { path: "/", entrypoint: "routes/index.astro" },
        { path: "/mycelium", entrypoint: "routes/mycelium.astro" },
        { path: "/pricing", entrypoint: "routes/pricing.astro" },
        { path: "/daily", entrypoint: "routes/daily.astro" },
        { path: "/random", entrypoint: "routes/random.astro" },
        { path: "/404", entrypoint: "routes/404.astro" },
        {
            path: "/dynamic-theme.css",
            entrypoint: "routes/dynamic-theme.css.ts",
        },
        { path: "/favicon.ico", entrypoint: "routes/favicon.ico.js" },
        { path: "/[...slug]", entrypoint: "routes/[...slug].astro" },
    ],
};
