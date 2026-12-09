---
title: launcher module
last_audited: 2026-07-06
publish: false
---

# launcher module

Command-palette and system-navigation module.

## Responsibilities

- Register launcher views (account, login, sharing, help, ask, welcome). Other modules register their own (the moderator panel lives in `moderator`).
- Register launcher action groups (navigation, notes, editor, sharing, system, debug, etc.).
- Provide launcher search-store wiring for note/command discovery.

## Entrypoints

- Manifest: `index.module.js`
- Search store: `search.js`
- Action bundles: `actions/*.js`
- View components: `views/*.svelte`

## Notes

- Treat command triggers and view metadata as a product contract: keep naming and behavior stable once exposed to users.
