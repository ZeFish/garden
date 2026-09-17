---
publish: false
---
# workers

Standalone Cloudflare Workers used by `stnd.gd` for background or scheduled operations that should not run inside the main web app runtime.

## Current workers

- `compost/` - daily scheduled cleanup worker that permanently deletes expired anonymous notes and related storage objects.

## Why this exists

The main app hides expired notes at query time, but storage reclamation needs an explicit scheduled job. `compost` enforces the 7-day expiry promise by cleaning D1 and R2.

## Operations

- Deploy from each worker folder (example: `apps/stnd.gd/workers/compost/`).
- Keep each worker's `wrangler.toml` scoped to only the bindings it needs.
- Treat workers as production infrastructure: changes should be reviewed like app code.
