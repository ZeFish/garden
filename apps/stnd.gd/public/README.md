---
publish: false
---
# public

Static assets served as-is by `stnd.gd`.

## What belongs here

- Static HTML demos and static media.
- Icons, logos, and plugin-related static payloads.
- Edge/static routing helpers such as `_headers` and `_routes.json`.

## Rules

- Keep this folder free of app business logic.
- Prefer generated or build-time assets in package pipelines when possible; use `public/` for runtime-static files only.
