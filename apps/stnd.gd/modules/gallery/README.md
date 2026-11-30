---
title: Gallery Module
last_audited: 2026-10-23
publish: false
---

# Gallery Module

Interactive photo selection, hover rings, multi-select shortcuts, and floating batch ZIP download toolbar for notes with `type: gallery`, `type: photo`, or `download: true`.

## Responsibilities

- Provide client-side photo interaction (selection rings, keyboard shortcuts, select-all, range selection).
- Render floating batch ZIP download toolbar for selected photographs.
- Inspect note frontmatter via `note:render` hook for `type: gallery` / `type: photo` and `download: true | false | original | medium`.
- Honor explicit opt-out `download: false` and account-wide `garden-download: false` kill-switches.
- Wire `[data-note-download]` triggers (header action next to Share, footer metadata action, authored `::download` widgets) and auto-insert a fallback download row when layout chrome is hidden.
- Fetch uncompressed original high-resolution assets directly from `/cdn/...` (stripping Cloudflare transform prefixes) unless `download: medium` is requested.
- Decouple gallery and download behavior from the Press engine via the server pipeline `note:render` hook.

## Entrypoints

- Manifest: `index.module.js`
- Client script: `gallery-client.ts`
- Styles: `styles.css`
- Server hook: `server/gallery-hook.ts`
- Unit tests: `__tests__/gallery-hook.test.ts`
