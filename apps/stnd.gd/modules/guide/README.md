---
title: guide module
last_audited: 2026-07-06
publish: false
---

# guide module

User-facing Garden guide routes and layouts.

## Responsibilities

- Serve `/guide` and `/guide/[...slug]`.
- Render guide content with module-local guide layouts.

## Entrypoints

- Manifest: `index.module.js`
- Routes: `routes/index.astro`, `routes/[...slug].astro`
- Layouts: `layouts/GuideLayout.astro`, `layouts/GuideManual.astro`
- Content: `content/*`
