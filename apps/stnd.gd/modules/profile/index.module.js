export default {
  id: "profile",
  name: "Profile & Discovery",
  description: "Public garden profiles and discovery redirects (/@username, /profile, /daily, /random)",
  routes: [
    { path: "/@[username]", entrypoint: "routes/@[username].astro" },
    { path: "/profile", entrypoint: "routes/profile.astro" },
    { path: "/daily", entrypoint: "routes/daily.astro" },
    { path: "/random", entrypoint: "routes/random.astro" },
  ],
};
