---
title: "@stnd/modules/llms"
created: 2026-12-09 00:40
modified: 2026-12-09 01:10
type: module
status: active
maturity: seed
tags:
  - module
  - stnd
  - ai
---

# @stnd/modules/llms

Serves `/llms.txt`, the site's front door for AI agents, in the [llms.txt](https://llmstxt.org) format: a title, a one-line summary, then sections of links.

## ELI5

An agent told "go read this site" starts here. The module writes the page, and the site's other modules fill it through the agent contract. The manual lists its pages, and the MCP module adds where the tools are. A site that loads nothing else still answers with its title.

## Use it

```js
standard({
  moduleLoad: ["@stnd/modules/llms"],
  llms: {
    title: "My Site",                  // default: config.title, then the hostname
    summary: "What this site is.",     // default: config.description
    details: "Anything an agent should read first.",
  },
});
```

The sections come from the [agent contract](../agents/README.md): each module declares, once, on `stnd:agents:register`, what it offers to agents. That is the same declaration `/api/mcp` serves. This module writes one `## section` per provider `section`. It lists the resources that have a `url` as links, and names the tools, which are called over MCP. Providers sharing a section merge. A section titled `Optional` is, by the llms.txt spec, the part an agent may skip.

## Config

| Key | Default | Meaning |
| :-- | :-- | :-- |
| `llms.title` | `config.title`, then the hostname | The H1 |
| `llms.summary` | `config.description` | The blockquote under it |
| `llms.details` | none | Free text before the sections |
| `llms.enabled` | `true` | `false` answers 404 |

The file is built once, at build time (`prerender = true`), so it works on static sites too and costs nothing per request. Links are absolute when the site declares `site` in its Astro config. A per-request index (a per-user garden, say) would be a route of its own, reading the same contract.

## Files

- `format.js`: the pure builder (`buildLlmsTxt`, `sectionsFromProviders`), testable alone.
- `route.js`: reads config and the providers on `stnd:agents:register`, answers `text/plain`.

## Consumers

- `apps/stnd.build`:
  - "AI access", from `@stnd/modules/mcp` (order `-10`, so it comes first);
  - the framework's MCP tools;
  - the manual, one section per chapter.
- `apps/reveal.photos`: the Reveal manual, one section per book.
- `@stnd/cli` templates `blog` and `garden`: their posts and pages, so every new project starts with both front doors.

## Tasks

- [ ] A Markdown twin of each page (`/manual/<slug>.md`), so agents read clean text instead of HTML [priority:: 2] [token_scale:: 3] [created:: 2026-12-09] [area:: framework]
- [ ] Move `apps/stnd.gd/modules/mcp`'s `/llms.txt` and `/@[username]/llms.txt` onto this module (second consumer) [priority:: 2] [token_scale:: 3] [created:: 2026-12-09] [area:: framework]
- [x] Have `@stnd/cli` templates load `@stnd/modules/llms` (blog and garden, with `@stnd/modules/mcp`) ✅ 2026-12-09
- [ ] Ship an `AGENTS.md` in the `@stnd/cli` templates that points coding agents at the laws and the module system [priority:: 2] [token_scale:: 2] [created:: 2026-12-09] [area:: framework]
