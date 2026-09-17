---
title: editor module
last_audited: 2026-07-06
publish: false
---

# editor module

Writer experience module for creating and editing notes.

## Responsibilities

- Register writer route(s) under `/writer/[...slug]`.
- Mount editor UI elements and toolbar extensions.
- Coordinate editor-side helpers (smart paste, codemirror integrations, image handling).

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/[...slug].astro`
- Actions: `actions.ts`
- UI/layouts: `layouts/*`, `ui/*`

## Notes

- This module drives high-touch UX. Keep interactions predictable and avoid cross-cutting side effects in editor hooks.
