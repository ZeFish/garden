export default {
  id: "legal",
  name: "Legal",
  description: "Terms of service and privacy policy routes",
  routes: [
    { path: "/terms", entrypoint: "routes/terms.astro" },
    { path: "/privacy", entrypoint: "routes/privacy.astro" },
  ],
};
