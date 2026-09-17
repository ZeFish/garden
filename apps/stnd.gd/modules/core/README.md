---
title: core module
last_audited: 2026-07-06
publish: false
---

# core module

Foundation module for Garden runtime, domain models, and primary app routes.

## Responsibilities

- Define core domain model surfaces (`Root`, `User`, `Author`, `Note`, `Garden`, `Mycelium`).
- Register primary app routes (`/`, `/@[username]`, `/daily`, `/random`, `/pricing`, etc.).
- Provide middleware, global actions, shared client boot, and app-level config.
- Mount base layouts and shared UI primitives.

## Entrypoints

- Manifest: `index.module.js`
- Models: `models/*`
- Routes: `routes/*`
- Middleware: `models/middleware.ts`
- Client boot: `client/boot.js`
- Styles: `styles.scss`

## Notes

- Treat this module as the app spine: changes here usually affect multiple user flows at once.
