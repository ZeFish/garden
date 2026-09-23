---
title: Gallery Module
last_audited: 2026-09-23
publish: false
---

# Gallery Module

Interactive photo selection, hover rings, multi-select shortcuts, and floating batch ZIP download toolbar for notes with `type: gallery` or `type: photo`.

## Responsibilities

- Provide client-side photo interaction (selection rings, keyboard shortcuts, select-all, range selection).
- Render floating batch ZIP download toolbar for selected photographs.
- Decouple gallery behavior from the Press engine via the server pipeline `note:render` hook.

## Entrypoints

- Manifest: `index.module.js`
- Client script: `gallery-client.ts`
- Styles: `styles.css`
- Server hook: `server/gallery-hook.ts`
