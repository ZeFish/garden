---
title: note module
last_audited: 2026-07-06
publish: false
---

# note module

Dynamic note-view rendering module.

## Responsibilities

- Register catch-all note route for published content.
- Compose note page layers (press rendering, metadata, backlinks, related, TOC, card surfaces).

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/[...slug].astro`
- Layout fragments: `layouts/*`

## Notes

- This module is central to public reading UX and SEO-visible output. Keep rendering changes intentional and tested across visibility modes.
