---
title: cite module
---

# cite module

## Purpose

Provides the floating text-selection toolbar (`SelectionToolbar.svelte`) and citation workflows (`::cite` launcher command and `Quote Selection` highlight action).

## Responsibilities

- Mount the floating selection toolbar in the garden reading surface (`stnd:client`).
- Render any action buttons contributed through `hooks["selection:action"]`.
- Register the `::cite` launcher command (`actions/cite.js`) to create a new note citing the current note.
- Register the `Quote Selection` selection action (`actions/quote.js`) to create a new note quoting highlighted text.

## Surface

- Manifest: `index.module.js`
- Client UI: `SelectionToolbar.svelte` (`stnd:client` hook)
- Launcher action: `actions/cite.js` (`launcher:action` hook)
- Selection action: `actions/quote.js` (`selection:action` hook)
