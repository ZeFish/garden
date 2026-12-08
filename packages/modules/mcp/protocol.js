/**
 * MCP protocol — the transport-free JSON-RPC 2.0 dispatcher behind `/api/mcp`.
 *
 * Knows nothing about any site. It serves whatever *providers* the modules
 * register on the `stnd:mcp:register` hook. A provider is plain data:
 *
 *   {
 *     resources: [{ uri, name, description?, mimeType?, read: async () => string | object }],
 *     tools:     [{ name, description, inputSchema, call: async (args) => string | object }],
 *   }
 *
 * `read` and `call` may return a string (sent as-is) or any value (sent as
 * pretty JSON). Pure: no Astro, no virtual modules, so it is testable alone.
 */

export const PROTOCOL_VERSION = "2024-11-05";

const asText = (value) =>
  typeof value === "string" ? value : JSON.stringify(value, null, 2);

const ok = (id, result) => ({ jsonrpc: "2.0", id, result });
const fail = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

/**
 * Merge providers into one catalog. Two providers claiming the same tool name
 * or resource URI is a configuration error: throw, never let one silently win.
 */
export function mergeProviders(providers) {
  const resources = new Map();
  const tools = new Map();
  for (const provider of providers.flat().filter(Boolean)) {
    for (const resource of provider.resources || []) {
      if (resources.has(resource.uri)) {
        throw new Error(`[stnd:mcp] resource "${resource.uri}" is registered twice`);
      }
      resources.set(resource.uri, resource);
    }
    for (const tool of provider.tools || []) {
      if (tools.has(tool.name)) {
        throw new Error(`[stnd:mcp] tool "${tool.name}" is registered twice`);
      }
      tools.set(tool.name, tool);
    }
  }
  return { resources, tools };
}

/**
 * Build the dispatcher. `serverInfo` is `{ name, version }` — the site's own
 * identity, declared by the site, never guessed here.
 */
export function createDispatcher({ providers, serverInfo }) {
  const { resources, tools } = mergeProviders(providers);

  async function processMessage(msg) {
    const { id = null, method, params } = msg || {};

    switch (method) {
      case "initialize":
        return ok(id, {
          protocolVersion: PROTOCOL_VERSION,
          serverInfo,
          capabilities: {
            resources: { subscribe: false, listChanged: false },
            tools: { listChanged: false },
          },
        });

      case "notifications/initialized":
      case "ping":
        return ok(id, {});

      case "resources/list":
        return ok(id, {
          resources: [...resources.values()].map(({ uri, name, description, mimeType }) => ({
            uri,
            name,
            description,
            mimeType: mimeType || "application/json",
          })),
        });

      case "resources/read": {
        const resource = resources.get(params?.uri);
        if (!resource) return fail(id, -32602, `Resource not found: ${params?.uri}`);
        const text = asText(await resource.read());
        return ok(id, {
          contents: [{ uri: resource.uri, mimeType: resource.mimeType || "application/json", text }],
        });
      }

      case "tools/list":
        return ok(id, {
          tools: [...tools.values()].map(({ name, description, inputSchema }) => ({
            name,
            description,
            inputSchema: inputSchema || { type: "object", properties: {} },
          })),
        });

      case "tools/call": {
        const tool = tools.get(params?.name);
        if (!tool) return fail(id, -32601, `Tool not found: ${params?.name}`);
        try {
          const text = asText(await tool.call(params?.arguments || {}));
          return ok(id, { content: [{ type: "text", text }] });
        } catch (err) {
          return ok(id, {
            isError: true,
            content: [{ type: "text", text: String(err?.message || err) }],
          });
        }
      }

      default:
        return fail(id, -32601, `Method not found: ${method}`);
    }
  }

  return {
    toolCount: tools.size,
    resourceCount: resources.size,
    /** Handle one JSON-RPC message or a batch. */
    handle(body) {
      return Array.isArray(body) ? Promise.all(body.map(processMessage)) : processMessage(body);
    },
  };
}
