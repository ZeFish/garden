---
title: user-feed module
last_audited: 2026-07-06
publish: false
---

# user-feed module

User feed route module (RSS/XML surfaces).

## Responsibilities

- Expose username-scoped feed endpoints for published note streams.

## Entrypoints

- Manifest: `garden-feeds.module.ts`
- Routes:
  - `/feed/@[username]`
  - `/feed/@[username].xml`
