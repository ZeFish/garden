---
title: raw module
last_audited: 2026-07-06
publish: false
---

# raw module

Raw note-view endpoint module.

## Responsibilities

- Provide `/[...slug]/raw` route for minimal raw-markdown viewing.
- Expose launcher action (`::raw`) for quick raw access.

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/raw.astro`
- Launcher action: `actions/raw.js`

## Notes

- Raw views must still honor note visibility and permission constraints.
