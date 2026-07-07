---
title: cdn module
last_audited: 2026-07-06
---

# cdn module

R2-backed content delivery route for published assets.

## Responsibilities

- Serve `/cdn/[...path]` objects from `GARDEN_BUCKET`.
- Return content-type metadata and long-lived cache headers for static asset delivery.

## Entrypoints

- Manifest: `cdn.module.ts`
- Route: `routes/[...path].js`

## Notes

- In development or missing-object cases, the route returns a controlled 404 response.
