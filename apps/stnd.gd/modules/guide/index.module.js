export default {
  id: "guide",
  name: "Guide",
  description: "Editorial guide and documentation for Standard Garden users.",
  // Product documentation, same family as "Field Guide" / "The Manual" in
  // the launcher — has no reason to be reachable on a reader's own domain.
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
    {
      path: "/docs",
      entrypoint: "./routes/docs-redirect.astro",
    },
    {
      path: "/docs/[...slug]",
      entrypoint: "./routes/docs-redirect.astro",
    },
    {
      path: "/manual",
      entrypoint: "./routes/docs-redirect.astro",
    },
    {
      path: "/manual/[...slug]",
      entrypoint: "./routes/docs-redirect.astro",
    },
  ],
};
