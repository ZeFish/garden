---
title: api module
last_audited: 2026-07-06
publish: false
---

# api module

API route declarations for Garden backend endpoints.

## Responsibilities

- Register `/api/*` routes used by publishing, profile/theme data, OG generation, and AI features.
- Centralize API surface declaration for module-based route loading.

## Entrypoints

- Manifest: `garden-api.module.ts`
- Related helper: `rate-limit.ts` (D1-backed fixed-window limiter, fail-open by design)

## Current route groups

- Publishing: `/api/publish`, `/api/publish/[slug]`, `/api/publish/attachment`
- User/profile: `/api/me`, `/api/users/[id]/custom.css`
- AI: `/api/ai/theme`, `/api/ai/ask`
- Assets: `/api/og.png`
