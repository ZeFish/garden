---
title: moderator module
last_audited: 2026-07-06
publish: false
---

# moderator module

Moderation action surface for Garden oversight operations.

## Responsibilities

- Expose moderation-related server actions for privileged workflows.

## Entrypoints

- Manifest: `index.module.js`
- Actions: `actions.ts`

## Notes

- Treat all moderator operations as privileged. Preserve role checks and auditability when extending this module.
