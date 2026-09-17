---
title: export module
last_audited: 2026-07-06
publish: false
---

# export module

Note and garden export capabilities.

## Responsibilities

- Provide markdown/plain-text note export endpoints.
- Expose launcher export actions (single note and full-garden export variants).

## Entrypoints

- Manifest: `index.module.js`
- Routes: `routes/md-endpoint.js`
- Actions: `actions/export.js`
- Helpers: `utils.js`

## Notes

- Export output format is part of user trust. Changes should preserve deterministic, portable output.
