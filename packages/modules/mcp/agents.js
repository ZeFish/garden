/**
 * `stnd:agents:register` — the MCP endpoint declares itself. It has a `url`
 * and no `read`, so llms.txt lists it and MCP does not serve it as a resource.
 */
import config from "virtual:stnd/config";

export default function mcpEndpoint() {
  if (config.mcp?.enabled === false) return null;
  return {
    section: "AI access",
    // Before the content: an agent should find the tools first.
    order: -10,
    resources: [
      {
        title: "MCP endpoint",
        url: "/api/mcp",
        description: "Model Context Protocol server (JSON-RPC over HTTP, plus SSE): this site's tools and readable resources.",
      },
    ],
  };
}
