---
title: scripts
aliases: []
created: 2026-07-14 22:45
modified: 2026-07-14 22:45
mode: read
publish: false
tags:
  - tooling
  - scripts
theme: technical
type: note
visibility: private
---

# scripts

> Utility scripts used for repository maintenance and audits.

## Current scripts

| Script | Purpose |
| :--- | :--- |
| `check-dead-references.mjs` | Scans README links/references and flags dead internal targets. |
| `check-core-routes.mjs` | Warns when a foundation module (`core`) holds feature routes instead of just the shell (Law 4). Never fails; `--strict` exits 1. |
| `check-astro-boundaries.mjs` | Law 4 for `.astro` files, which `pnpm boundaries` (dependency-cruiser) cannot parse: warns when a module imports from a sibling that is not a foundation module. Never fails; `--strict` exits 1. |

## Usage

Run from repo root:

```bash
node scripts/check-dead-references.mjs
```

## Conventions

- Keep scripts idempotent and safe to run multiple times.
- Prefer read-only checks unless a script name explicitly indicates mutation.
- Document every new script in this README when added.
