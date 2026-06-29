export default {
  id: "guide",
  name: "Guide",
  description: "Editorial guide and documentation for Standard Garden users.",
  routes: [
    {
      path: "/guide",
      entrypoint: "./routes/index.astro",
    },
    {
      path: "/guide/[...slug]",
      entrypoint: "./routes/[...slug].astro",
    },
  ],
};
