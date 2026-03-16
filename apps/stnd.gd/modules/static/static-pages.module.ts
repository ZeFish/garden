export default {
  id: "static",
  name: "Static Pages",
  routes: [
    {
      path: "/.well-known/appspecific/com.chrome.devtools.json",
      entrypoint: "routes/com.chrome.devtools.json.ts",
    },
    { path: "/standard", entrypoint: "routes/[...slug].astro" },
    { path: "/i18n-demo", entrypoint: "routes/[...slug].astro" },
    { path: "/night-moves", entrypoint: "routes/[...slug].astro" },
    { path: "/toc-test", entrypoint: "routes/[...slug].astro" },
    { path: "/readme", entrypoint: "routes/[...slug].astro" },
    { path: "/architecture", entrypoint: "routes/[...slug].astro" },
    { path: "/obsidian", entrypoint: "routes/[...slug].astro" },
  ],
};
