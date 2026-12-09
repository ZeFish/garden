---
title: "@stnd/modules/agents"
created: 2026-12-09 01:10
modified: 2026-12-09 01:40
type: module
status: active
maturity: seed
tags:
  - module
  - stnd
  - ai
---

# @stnd/modules/agents

The agent contract: what a module offers to AI agents, declared once. It is not a module you load. It is the shape that the agent output modules read.

## ELI5

A module says once "here are my pages, here are my actions". Then every way an AI can reach the site shows that same list:

- `/llms.txt` (`@stnd/modules/llms`) lists the pages as links and names the actions.
- `/api/mcp` (`@stnd/modules/mcp`) lets the AI read the pages and call the actions.

When a new agent format arrives, it becomes one more reader of the list. Nobody declares twice.

## Declare

```js
// modules/notes/index.module.js
hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] }

// modules/notes/agents.js — called with { request, origin }
export default function () {
  return {
    section: "Notes",                 // heading in llms.txt
    text: "Everything I wrote.",      // a line under it
    order: 0,                         // lower first, then registration order
    resources: [
      { title: "On light", url: "/notes/on-light", description: "…", mimeType: "text/markdown", read: () => body },
    ],
    tools: [{
      name: "search_notes",
      description: "Search the notes",
      inputSchema: { type: "object", properties: { q: { type: "string" } }, required: ["q"] },
      call: ({ q }) => search(q),
    }],
  };
}
```

A handler returns a provider, an array of providers, or nothing.

| A resource with… | In llms.txt | Over MCP |
| :-- | :-- | :-- |
| `url` | a link | — |
| `read` | — | readable (its `uri`, or else its absolute `url`) |
| both | a link | readable at the page's own URL |

Tools are called over MCP and named in llms.txt. Relative URLs resolve against the site's canonical origin (`site` in the Astro config), so a resource's URI is the same on every deploy.

## Files

- `contract.js`: `AGENTS_HOOK`, `collectProviders(results, origin)` (flatten, order, absolute URLs) and `absoluteUrl`. Pure, testable alone.
- `contract.test.js`: one declaration feeding both outputs.

## Consumers

- `@stnd/modules/llms` and `@stnd/modules/mcp`, the readers.
- `@stnd/modules/manual`: `createManual().agentProviders()` turns any manual into providers, one per chapter.
- `apps/reveal.photos`: its manual.
- `@stnd/cli` templates `blog` and `garden`: their posts and pages (`modules/*/agents.js`).
- `apps/stnd.build`:
  - the manual declares its pages, one provider per chapter;
  - `modules/mcp` declares `@stnd/docs`'s `frameworkProvider`;
  - `@stnd/modules/mcp` declares its own endpoint.

## Tasks

- [ ] Decide who may call a tool before any tool that writes: the contract carries no permission yet; tools should check `@stnd/account` roles (claud-ia's `commande`, `suivi`, `soumission` are the first candidates) [priority:: 1] [token_scale:: 3] [created:: 2026-12-09] [area:: framework]
- [ ] Move `apps/stnd.gd/modules/mcp` (its hand-written MCP and llms.txt, including per-user ones) onto the contract [priority:: 2] [token_scale:: 3] [created:: 2026-12-09] [area:: framework]
- [ ] `@stnd/modules/content` declares its pages too, once an app loads it (none does today) [priority:: 3] [token_scale:: 1] [created:: 2026-12-09] [area:: framework]
- [ ] Let the launcher declare its commands here, so they become MCP tools (see the vault ticket "Commandes MCP par module dans Standard") [priority:: 2] [token_scale:: 3] [created:: 2026-12-09] [area:: framework]
