---
publish: false
---
# Web Source (`apps/web/src`)

This is the working shop. Everything in here either renders the interface, handles a request, or supports both. We keep it lean, we keep it obvious, and we keep it fast.

## What lives here

- `pages/` — Routes and API endpoints. Public face and edge logic.
- `modules/core/ui/` — Astro and Svelte components. UI parts, no business logic. (Formerly `components/`)
- `layouts/` — Page shells and global structure.
- `garden/` — Domain models. Root, Garden, Note, Author, User.
- `press/` — Rendering engine and typography helpers.
- `spores/` — Folio system features. Optional, removable, contained.
- `shared/` and `shed/` — Pure utilities and small helpers.
- `actions/` — Astro Actions (server mutations).

## Rules we don’t bend

- Root first. Domain logic starts from `Root` and flows into `Garden`.
- No backward compatibility layers. Old paths get removed, not preserved.
- `.astro` stays thin. Logic belongs in models and helpers.
- Features stay in their slice. No cross‑pollination between siblings.

## How to navigate

Start with `garden/Root.ts` to understand the request context. Then read `garden/Garden.ts` for the orchestration layer. From there, `Note.ts` and `Author.ts` are the workhorses.

This folder is the engine room. Keep it clean, and the machine hums.
