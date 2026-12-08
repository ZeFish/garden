import config from "virtual:stnd/config";
// @ts-ignore
import { runHook } from "virtual:stnd/hooks";
import { createDispatcher, PROTOCOL_VERSION } from "./protocol.js";
import { AGENTS_HOOK, collectProviders } from "../agents/contract.js";

/**
 * `/api/mcp` — the site's Model Context Protocol endpoint.
 *
 * Transport only (HTTP JSON-RPC + legacy SSE). What the server knows comes
 * from the providers modules register on `stnd:agents:register` (the agent
 * contract, ../agents/contract.js), read per request so a provider may depend
 * on it. The site's name comes from `config.mcp.name` or its title.
 */

export const prerender = false;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-session-id, mcp-session-id",
};

const json = (body, status = 200) =>
  new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8" },
  });

// SSE sessions opened on this isolate (legacy MCP SSE transport).
const activeSessions = new Map();

async function getDispatcher(request, url, site) {
  // The site's canonical origin when declared, so resource URIs are stable.
  const origin = (site && site.origin) || url.origin;
  const providers = collectProviders(await runHook(AGENTS_HOOK, { request, origin }), origin);
  const mcp = config.mcp || {};
  return createDispatcher({
    providers,
    serverInfo: {
      name: mcp.name || config.title || "standard-site",
      version: mcp.version || "0.1.0",
    },
  });
}

function disabled() {
  return config.mcp?.enabled === false;
}

export const OPTIONS = async () => new Response(null, { status: 204, headers: CORS_HEADERS });

export const GET = async ({ request, url, site }) => {
  if (disabled()) return new Response(null, { status: 404 });

  const wantsSSE =
    (request.headers.get("accept") || "").includes("text/event-stream") ||
    url.searchParams.get("transport") === "sse";

  if (wantsSSE) {
    const sessionId = crypto.randomUUID();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    activeSessions.set(sessionId, writer);
    writer
      .write(new TextEncoder().encode(`event: endpoint\ndata: ${url.pathname}?sessionId=${sessionId}\n\n`))
      .catch(() => activeSessions.delete(sessionId));
    return new Response(readable, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  }

  const dispatcher = await getDispatcher(request, url, site);
  const info = (await dispatcher.handle({ method: "initialize" })).result.serverInfo;
  return json({
    ...info,
    protocolVersion: PROTOCOL_VERSION,
    status: "online",
    capabilities: { resources: { count: dispatcher.resourceCount }, tools: { count: dispatcher.toolCount } },
    endpoints: { sse: `${url.pathname}?transport=sse`, messages: url.pathname },
  });
};

export const POST = async ({ request, url, site }) => {
  if (disabled()) return new Response(null, { status: 404 });

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error: Invalid JSON" } }, 400);
  }

  const dispatcher = await getDispatcher(request, url, site);
  const response = await dispatcher.handle(body);

  const sessionId = url.searchParams.get("sessionId") || request.headers.get("x-session-id");
  const writer = sessionId && activeSessions.get(sessionId);
  if (writer) {
    writer
      .write(new TextEncoder().encode(`event: message\ndata: ${JSON.stringify(response)}\n\n`))
      .catch(() => activeSessions.delete(sessionId));
  }

  return json(response);
};
