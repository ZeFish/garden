/**
 * MCP module — gives a Standard site its own Model Context Protocol endpoint.
 *
 * Transport only: `/api/mcp` serves whatever the site's modules register on
 * the `stnd:mcp:register` logic hook. Opt-in: `moduleLoad: ["@stnd/modules/mcp"]`.
 */
export default {
  id: "stnd-mcp",
  name: "Stnd :: MCP",
  description: "Serves /api/mcp, a Model Context Protocol endpoint fed by the providers modules register.",
  routes: [{ path: "/api/mcp", entrypoint: "./route.js" }],
};
