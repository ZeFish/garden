/**
 * GARDEN MCP MODULE
 *
 * Exposes a read-only Model Context Protocol (MCP) Streamable HTTP endpoint
 * and an llms.txt index for every public Standard Garden:
 * - /mcp and /llms.txt (on custom domains)
 * - /@[username]/mcp and /@[username]/llms.txt (on standard.garden)
 */

export default {
  id: "mcp",
  name: "Garden MCP",
  description:
    "Read-only MCP endpoint and llms.txt discovery for public Standard Gardens.",

  routes: [
    { path: "/mcp", entrypoint: "./routes/mcp.ts" },
    { path: "/@[username]/mcp", entrypoint: "./routes/user-mcp.ts" },
    { path: "/llms.txt", entrypoint: "./routes/llms.txt.ts" },
    { path: "/@[username]/llms.txt", entrypoint: "./routes/user-llms.txt.ts" },
  ],
};
