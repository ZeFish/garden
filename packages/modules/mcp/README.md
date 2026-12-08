---
title: "@stnd/modules/mcp"
created: 2026-12-08 23:50
modified: 2026-12-08 23:50
type: module
status: active
maturity: seed
tags:
  - module
  - stnd
  - mcp
---

# @stnd/modules/mcp

Gives a Standard site its own [Model Context Protocol](https://modelcontextprotocol.io) endpoint at `/api/mcp`, so an AI client can query the site.

## ELI5

The module is the plug, not what flows through it. It speaks the protocol (JSON-RPC over HTTP, plus the legacy SSE stream) and serves whatever the site's other modules hand it. A site with nothing registered answers with zero tools.

## Use it

```js
standard({ moduleLoad: ["@stnd/modules/mcp"] });
```

Then register a **provider** from any module, on the `stnd:mcp:register` logic hook:

```js
// modules/notes/index.module.js
hooks: { "stnd:mcp:register": [{ action: "./mcp-provider.js", server: true }] }

// modules/notes/mcp-provider.js
export default function () {
  return {
    resources: [{ uri: "notes://all", name: "All notes", read: () => listNotes() }],
    tools: [{
      name: "search_notes",
      description: "Search the site's notes",
      inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] },
      call: ({ q }) => searchNotes(q),
    }],
  };
}
```

`read` and `call` may return a string (sent as-is) or any value (sent as JSON). A tool that throws answers with `isError: true`. Two providers claiming the same tool name or resource URI is an error, never a silent override.

## Config

| Key | Default | Meaning |
| :-- | :-- | :-- |
| `mcp.name` | `config.title` | The server name the endpoint reports |
| `mcp.version` | `0.1.0` | The server version it reports |
| `mcp.enabled` | `true` | `false` answers 404 |

The route is server-rendered (`prerender = false`): the site needs an SSR adapter.

## Files

- `protocol.js`: the pure dispatcher (`createDispatcher`, `mergeProviders`), testable alone.
- `route.js`: the HTTP/SSE transport, reads the providers from `runHook("stnd:mcp:register")`.

## Consumers

- `apps/stnd.build`: registers `@stnd/mcp`'s `frameworkProvider` (the framework's laws, tokens, utilities, linters).

## Tasks

- [ ] Move `apps/stnd.gd/modules/mcp` (the Garden's read-only MCP) onto this transport: it is the second consumer [priority:: 2] [token_scale:: 3] [created:: 2026-12-08] [area:: framework]
- [ ] Serve the Streamable HTTP transport (protocol `2025-06-18`) alongside the legacy SSE one [priority:: 3] [token_scale:: 2] [created:: 2026-12-08] [area:: framework]
