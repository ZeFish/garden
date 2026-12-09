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
- Own its image upload: `uploadImage` (`actions.ts`) stores a pasted or dropped image in R2 under its content hash, once, and records it against the note. Rate limit, storage quota and SVG script checks live there; tests in `__tests__/`.
- Not documents: turning Word, PDF or HTML into a note is `stnd ingest`'s job (the old `upload-system` drop zone was removed on 2026-12-09).

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/[...slug].astro`
- Actions: `actions.ts` (`uploadImage`)
- UI/layouts: `layouts/*`, `ui/*`

## Notes

- This module drives high-touch UX. Keep interactions predictable and avoid cross-cutting side effects in editor hooks.
