/**
 * MCP module — gives a Standard site its own Model Context Protocol endpoint.
 *
 * Transport only: `/api/mcp` serves what the site's modules declare on the
 * `stnd:agents:register` hook (the agent contract). Opt-in:
 * `moduleLoad: ["@stnd/modules/mcp"]`.
 */
export default {
  id: "stnd-mcp",
  name: "Stnd :: MCP",
  description: "Serves /api/mcp, a Model Context Protocol endpoint fed by the agent contract.",
  routes: [{ path: "/api/mcp", entrypoint: "./route.js" }],
  // Declares the endpoint itself, so llms.txt (if loaded) points agents at it.
  hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] },
};
