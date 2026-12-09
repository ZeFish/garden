---
title: scripts
aliases: []
created: 2026-07-14 22:45
modified: 2026-11-24 07:20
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
| `check-module-boundaries.mjs` | Law 4 across every app and every channel: imports in `.js`/`.ts`/`.svelte`/`.astro`, calls to a sibling module's Astro actions, and `fetch` to a sibling's API routes. A ratchet: today's violations live in `module-boundaries.baseline.json`; `--ratchet` (in `pnpm check`) fails on any new one, `--update-baseline` locks in a fix. Custom events crossing modules are listed as information. An app without manifests (Reveal) names its composition root in `package.json` (`stnd.compositionRoot`): that module may import all the others, and nothing may import it. |
| `sync-vault-assets.mjs` | Copies `private/fonts/*/README.md` and canonical `private/themes/*/<name>.md` notes into `Atelier/Kernel/Fonts` and `Atelier/Kernel/Themes` (skips unchanged files and skips cleanly if vault is absent). |

## Usage

Run from repo root:

```bash
node scripts/check-dead-references.mjs
```

## Conventions

- Keep scripts idempotent and safe to run multiple times.
- Prefer read-only checks unless a script name explicitly indicates mutation.
- Document every new script in this README when added.
