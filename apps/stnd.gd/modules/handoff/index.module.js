export default {
  id: "handoff",
  name: "App Handoff",
  description: "Session handoff and companion app connection routes (Reveal, Obsidian)",
  routes: [
    { path: "/connect/[app]", entrypoint: "routes/connect/[app].astro" },
    { path: "/handoff", entrypoint: "routes/handoff.ts" },
    { path: "/handoff/receive", entrypoint: "routes/handoff-receive.ts" },
    { path: "/handoff/forget", entrypoint: "routes/handoff-forget.ts" },
  ],
};
