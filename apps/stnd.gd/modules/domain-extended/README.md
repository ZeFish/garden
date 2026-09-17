---
title: domain-extended module
last_audited: 2026-07-06
publish: false
---

# domain-extended module

Advanced custom-domain action surface.

## Responsibilities

- Expose domain-related server actions that go beyond baseline profile routing.

## Entrypoints

- Manifest: `index.module.js`
- Actions: `actions.ts`
- Tests: `__tests__/domain.test.ts`

## Notes

- Domain behavior is security-sensitive and deployment-sensitive. Keep validation and ownership checks explicit.
