---
title: "@stnd/modules/mcp"
created: 2026-12-08 23:50
modified: 2026-12-09 01:10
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

Then declare what a module offers on the `stnd:agents:register` hook, using the [agent contract](../agents/README.md). The same declaration feeds `/llms.txt` when the site loads `@stnd/modules/llms`:

```js
// modules/notes/index.module.js
hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] }

// modules/notes/agents.js
export default function () {
  return {
    section: "Notes",
    resources: [{ title: "On light", url: "/notes/on-light", read: () => body }],
    tools: [{
      name: "search_notes",
      description: "Search the site's notes",
      inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] },
      call: ({ q }) => searchNotes(q),
    }],
  };
}
```

MCP serves every resource that has `read` (at its `uri`, or else its absolute `url`) and every tool. `read` and `call` may return a string (sent as-is) or any value (sent as JSON). A tool that throws answers with `isError: true`. Two providers claiming the same tool name or resource URI is an error, never a silent override.

## Config

| Key | Default | Meaning |
| :-- | :-- | :-- |
| `mcp.name` | `config.title` | The server name the endpoint reports |
| `mcp.version` | `0.1.0` | The server version it reports |
| `mcp.enabled` | `true` | `false` answers 404 |

The route is server-rendered (`prerender = false`): the site needs an SSR adapter.

## With `@stnd/modules/llms`

This module declares its own endpoint (`agents.js`): a resource with a `url` and no `read`. So `/llms.txt` lists it first, under "AI access", and MCP does not serve it. Nothing to configure.

## Files

- `protocol.js`: the pure dispatcher (`createDispatcher`, `mergeProviders`), testable alone.
- `route.js`: the HTTP/SSE transport; reads the providers from `runHook("stnd:agents:register")` on each request.
- `agents.js`: declares the endpoint itself, for `/llms.txt`.

## Consumers

- `apps/stnd.build`: declares `@stnd/docs`'s `frameworkProvider` (the framework's laws, tokens, utilities, linters) and the manual's pages (readable as Markdown).

## Tasks

- [ ] Move `apps/stnd.gd/modules/mcp` (the Garden's read-only MCP) onto this transport: it is the second consumer [priority:: 2] [token_scale:: 3] [created:: 2026-12-08] [area:: framework]
- [ ] Serve the Streamable HTTP transport (protocol `2025-06-18`) alongside the legacy SSE one [priority:: 3] [token_scale:: 2] [created:: 2026-12-08] [area:: framework]
