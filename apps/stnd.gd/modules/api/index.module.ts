export default {
  id: "api",
  name: "API",
  routes: [
    { path: "/api/og.png", entrypoint: "routes/api/og.png.js" },
    { path: "/api/admin/assets", entrypoint: "routes/api/admin/assets.ts" },
    {
      path: "/api/users/[id]/custom.css",
      entrypoint: "routes/api/users/[id]/custom.css.ts",
    },
    {
      path: "/api/me",
      entrypoint: "routes/api/me.ts",
    },
    {
      path: "/api/publish",
      entrypoint: "routes/api/publish/index.ts",
    },
    {
      // A rest parameter: a note's permalink can hold slashes ("5-reference/overview"),
      // and a single-segment route answered 404 for those — they could not be updated or removed.
      path: "/api/publish/[...slug]",
      entrypoint: "routes/api/publish/[slug].ts",
    },
    {
      path: "/api/publish/attachment",
      entrypoint: "routes/api/publish/attachment.ts",
    },
    {
      path: "/api/ai/theme",
      entrypoint: "routes/api/ai/theme.ts",
    },
    {
      path: "/api/ai/ask",
      entrypoint: "routes/api/ai/ask.ts",
    },
    {
      path: "/api/ai/inquire",
      entrypoint: "routes/api/ai/inquire.ts",
    },
  ],
};
