export default {
  id: "guide",
  name: "Guide",
  description: "Editorial guide and documentation for Standard Garden users.",
  filter: { domain: "standard.garden" },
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
