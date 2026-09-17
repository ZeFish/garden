---
title: static module
last_audited: 2026-07-06
publish: false
---

# static module

Static page routing module for curated content pages and well-known endpoints.

## Responsibilities

- Register fixed routes mapped to static markdown-backed pages.
- Serve app-specific well-known endpoint(s) used by tooling integrations.

## Entrypoints

- Manifest: `static-pages.module.ts`
- Routes: `routes/[...slug].astro`, `routes/com.chrome.devtools.json.ts`
- Content source: `content/*`

## Notes

- Keep static route list explicit to avoid accidental overlap with dynamic note routing.
