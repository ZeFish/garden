export default {
  id: "guide",
  name: "Guide",
  description: "Editorial guide and documentation for Standard Garden users.",
  routes: [
    {
      path: "/docs",
      entrypoint: "./routes/index.astro",
    },
    {
      path: "/docs/[...slug]",
      entrypoint: "./routes/[...slug].astro",
    },
  ],
};
