---
title: Garden CLI
aliases:
  - garden-cli
created: 2026-12-03
modified: 2026-12-08
maturity: sprout
mode: read
publish: false
status: active
tags:
  - project
  - stnd
  - garden
theme: maker
type: project
visibility: private
---

# Standard Garden CLI (`@stnd/garden`)

Lightweight product CLI for **Standard Garden** (`standard.garden`).

Allows publishing, unpublishing, syncing, and compiling local Markdown notes to HTML without needing Obsidian or the full monorepo.

## Commands

- `garden push <file.md...>` — publish or update notes via `PUT /api/publish/:slug`, and sync local frontmatter (`garden-url`, `garden-short`, `permalink`) and Obsidian's `onlineLedger`
  - Refuses to overwrite a note changed online after the file was last written: it reads the online index (`GET /api/publish`), matches the note by its `garden-short` id (or its slug), and compares dates. No local state file. `--force` overwrites on purpose.
- `garden unpublish <file.md | slug...>` — unpublish notes via `DELETE /api/publish/:slug` (idempotent on `404`), and clean `garden-url`, `garden-short`, and `onlineLedger` locally
- `garden sync [vault-dir]` — compare local notes against the online ledger
- `garden <file.md | dir>` — compile standalone HTML or an offline site via `@stnd/press`
