#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "../src/server.js";

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("[stnd-mcp] Standard Framework MCP Server running on stdio");
}

main().catch((err) => {
  console.error("[stnd-mcp] Fatal error:", err);
  process.exit(1);
});
