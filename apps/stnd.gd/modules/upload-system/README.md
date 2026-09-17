---
title: upload-system module
last_audited: 2026-07-06
publish: false
---

# upload-system module

Global drag-and-drop upload integration for Garden.

## Responsibilities

- Mount global drop-zone UI on the client.
- Expose upload-related server actions used by editor and note workflows.

## Entrypoints

- Manifest: `index.module.js`
- Client UI: `GlobalDropZone.svelte` (`stnd:client` hook)
- Actions: `actions.ts`
