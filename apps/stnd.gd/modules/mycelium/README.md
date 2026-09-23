---
title: Mycelium Module
last_audited: 2026-09-23
publish: false
---

# Mycelium Module

Network discovery and exploration surface for public notes published across Standard Garden.

## Responsibilities

- Render the public discovery page at `/mycelium` with note cards, topic filters, and search.
- Expose the `getMycelium` Astro Action for paginated feed retrieval and client-side filtering.
- Keep the core Mycelium graph engine (embeddings, backlinks, and graft generation) isolated in `modules/core/models/Mycelium.ts`.

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/mycelium.astro` (`/mycelium`)
- Actions: `actions.ts` (`getMycelium`)
- UI Components: `ui/MyceliumView.svelte`
