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

Allows publishing, unpublishing, syncing, and compiling local Markdown notes to HTML without needing any editor or the full monorepo. The CLI knows nothing about Obsidian or any other editor: a folder of Markdown is enough.

## Signing in

Two ways, and only two:

- **An API key**: `--key <key>`, or the environment variable `STANDARD_GARDEN_API_KEY` (or `STND_API_KEY`).
- **A browser login**: `garden login` opens the Standard Garden connect page, and the key comes back to this computer only. It is saved to `~/.config/garden/credentials.json`, readable by you alone. `garden logout` removes it.

An explicit key always wins over a saved login.

## Commands

- `garden login [--url site]` — connect this computer through the browser
- `garden logout` — forget the saved login on this computer
- `garden whoami` — the account behind the key, how it signed in, its tier and size (`GET /api/me`)
- `garden list [--json]` — the notes online for this account (`GET /api/publish`)
- `garden push <file.md...>` — publish or update notes via `PUT /api/publish/:slug`, and write `garden-url`, `garden-short` and `permalink` back into the file
  - Refuses to overwrite a note changed online after the file was last written: it reads the online index, matches the note by its `garden-short` id (or its slug), and compares dates. No local state file. `--force` overwrites on purpose.
- `garden pull <slug> [--out dir] [--force]` — download an online note to a file, keeping its online date; refuses to replace a file unless `--force`
- `garden new "Title" [--out dir]` — create a local note with a title and a date, ready to push
- `garden sync [dir] [--apply] [--json]` — compare a folder with the garden and show a plan: create, update, up to date, conflict, unpublish, or online only. Preview by default; `--apply` creates, updates, downloads and unpublishes. A note that is online and lacks what it takes to publish (a `publish` of `true` or a date, and a `visibility`) is taken offline; the garden keeps what it deletes for 30 days, and the file stays on this computer.
- `garden unpublish <file.md | slug...>` — unpublish via `DELETE /api/publish/:slug` (idempotent on `404`), and remove `garden-url` and `garden-short` from the file
- `garden <file.md | dir> [options]` — compile standalone HTML or an offline site via `@stnd/press`
