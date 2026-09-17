---
title: graft module
last_audited: 2026-07-06
publish: false
---

# graft module

Global selection-toolbar module.

## Responsibilities

- Mount the floating graft toolbar in the global client surface.
- Surface actions contributed through graft hooks from other modules.
- Keep selection-based interactions centralized and lightweight.

## Entrypoints

- Manifest: `index.module.js`
- Client UI: `GraftToolbar.svelte` (`stnd:client` hook)

## Notes

- This module provides the host toolbar only; concrete quote/cite actions are contributed by modules such as `graft-cite`.
