---
title: graft-cite module
last_audited: 2026-07-06
publish: false
---

# graft-cite module

Citation and quote-driven note creation actions.

## Responsibilities

- Add `::cite` launcher action to create a new note referencing the current one.
- Add graft selection action (`Quote Selection`) for text-highlight workflows.

## Entrypoints

- Manifest: `index.module.js`
- Launcher action: `actions/cite.js`
- Graft action: `actions/graft.js`

## Notes

- This module is content-linking focused. Keep generated citation formats stable and readable.
