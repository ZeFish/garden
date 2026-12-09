---
title: "@stnd/docs"
aliases: []
created: 2026-10-23 13:15
modified: 2026-12-08 23:50
last_audited: 2026-10-23
audit_interval_days: 90
next_audit: 2027-01-21
audit_priority: 4
maturity: sprout
mode: read
publish: true
status: active
tags:
  - package
  - stnd
  - mcp
  - ai
theme: maker
type: package
visibility: public
---

# @[stnd](../README)/docs

The framework's documentation. It holds the manual's Markdown pages (`content/`, which stnd.build renders), and it serves them as the **Standard Framework MCP Server** (Model Context Protocol). It guides humans and AI coding agents by exposing the core laws, unified hooks specifications, CSS design tokens, HTML utility classes, and real-time architectural compliance auditors. **Scope rule:** `@stnd/docs` stays strictly scoped to the `@stnd/*` framework — app-specific MCP servers (such as `apps/reveal/mcp`) live inside their own app folder.

## Features

- **Resources (`stnd://...`)**:
  - `stnd://framework/laws` — The non-negotiable laws and conventions of the Utopie ecosystem.
  - `stnd://framework/hooks` — Unified Hooks system reference (`runHook`, `runPipeline`, UI slots `<Hook />`, Action extensions, and the `server: true` rule).
  - `stnd://framework/tokens` — Live extract of all official CSS variables and OKLCH color roles from `@stnd/styles`.
  - `stnd://framework/utilities` — Standard HTML utility classes (Swiss grid `1-12`, hybrid spacing scale, typographic steps, borders, elevation) and semantic component vocabulary (`button`, `article.card`, `.btn-group`, `.badge`, `.tag`).
  - `stnd://crafts/all` — The Three Crafts overview (Writer, Builder, Craftsman) with mental models and constraints.
  - `stnd://crafts/writer` — Master Blueprint for Writers (Markdown conventions, frontmatter lifecycle, digital garden).
  - `stnd://crafts/builder` — Master Blueprint for Builders (vertical slices, Cloudflare edge, the laws).
  - `stnd://crafts/craftsman` — Master Blueprint for Craftsmen (OKLCH tokens, 1rlh harmonics, live Workshop `]`).
  - `stnd://cookbook/all` — The progressive cookbook recipes (0 to 7) with scaffolding commands and topologies.
- **Tools**:
  - `stnd_get_craft_guide` — Retrieve the architectural blueprint, rules, and commands for a craft persona (`writer`, `builder`, `craftsman`).
  - `stnd_get_cookbook_recipe` — Look up progressive cookbook recipes (`patterns`, `landing`, `blog`, `add-anything`, `garden`, `intention`, `photo`).
  - `stnd_get_utilities` — Search HTML utilities and semantic component patterns with markup examples.
  - `stnd_get_tokens` — Search design tokens by category (`color`, `token`, `typography`, `grid`) or keyword.
  - `stnd_get_hooks_info` — Retrieve signatures and rules for logic hooks, pipelines, and action extensions.
  - `stnd_audit_app` — Run a complete architectural audit of an application (e.g. `apps/stnd.gd`).
  - `stnd_audit_module` — Audit an individual vertical slice in `modules/*`.
  - `stnd_lint_markup` — Validate HTML, Astro, or Svelte snippets for forbidden button classes, literal colors, and token smells.

## Running the Server

### 1. Remote Endpoint (Zero Local Setup)

The Standard MCP Server is deployed live on edge Cloudflare Workers via `stnd.build`. The HTTP transport is the shared [`@stnd/modules/mcp`](../modules/mcp/README.md) module; this package only supplies the knowledge, as `frameworkProvider` (`@stnd/docs/provider`), which `stnd.build` declares on the `stnd:agents:register` hook (the [agent contract](../modules/agents/README.md)), so `/api/mcp` serves it and `/llms.txt` names its tools. The two filesystem auditors (`stnd_audit_app`, `stnd_audit_module`) are local-only: a Worker has no disk.

- **Endpoint URL**: `https://stnd.build/api/mcp`
- **Supported Transports**: SSE (`text/event-stream` via GET) & JSON-RPC 2.0 (via POST) with full CORS headers.

#### Remote Configuration for Cursor / Claude Desktop / Antigravity

```json
{
  "mcpServers": {
    "stnd-remote": {
      "url": "https://stnd.build/api/mcp"
    }
  }
}
```

### 2. Local StdIO Server (Offline / CI)

#### Via CLI

```bash
pnpm --filter @stnd/docs start
# or directly:
node packages/docs/bin/stnd-mcp.js
```

#### In Zed (`~/.config/zed/settings.json`)

```json
{
  "context_servers": {
    "stnd": {
      "command": "node",
      "args": ["/Users/francisfontaine/Documents/GitHub/utopie/packages/docs/bin/stnd-mcp.js"]
    }
  }
}
```

#### In Claude Desktop (`claude_desktop_config.json`)

```json
{
  "mcpServers": {
    "stnd": {
      "command": "node",
      "args": ["/Users/francisfontaine/Documents/GitHub/utopie/packages/docs/bin/stnd-mcp.js"]
    }
  }
}
```

## Architecture Audit Rules

The auditor enforces the invariants defined in the root README:
1. **Law #1**: No backward compatibility shims.
2. **Law #3**: `.astro` files hold no business logic (queries and mutations belong in domain models or actions).
3. **Law #4**: Vertical slices & one-way dependency flow (feature modules must never import from sibling feature modules).
4. **Law #5**: Minimal `src/` (feature logic belongs in `modules/`).
5. **Component Vocabulary**: Zero-class `button` is the primary action (no `.primary`), `.secondary` renamed to `.accent`, `article.card` with header/body/footer structure.
6. **Styling Rules**: Zero literal hex/rgb colors, no fallback smell on framework tokens (`var(--x, fallback)`).
