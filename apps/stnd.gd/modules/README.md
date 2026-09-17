---
title: stnd.gd modules
last_audited: 2026-07-06
publish: false
---

# stnd.gd module system

This folder is the feature architecture of `stnd.gd`.

Each module is a vertical slice: routes, actions, hooks, UI, and local helpers stay together in one folder. The app is assembled by loading module manifests, not by spreading feature code across many unrelated roots.

## How Standard framework modules are used here

`stnd.gd` runs on `@stnd/core`, which provides:
- module discovery from the configured module folder,
- route/action/hook registration from manifests,
- runtime composition via virtual module generation.

In this app, module manifests are primarily:
- `index.module.js` (most modules),
- `*.module.ts` (a few route-focused modules).

## Module contract used by this app

A module can declare one or more of:
- `routes`: route injections for Astro endpoints/pages,
- `actions`: server action bundles,
- `hooks`: runtime UI/action extensions (for launcher, editor-toolbar, client mounts, graft actions),
- `scripts` / `styles`: client/runtime assets,
- `middleware`: request pipeline hooks (used by core).

## Rules for contributors and agents

- Put feature behavior in the owning module folder.
- Keep cross-module imports explicit and minimal.
- Prefer updating module manifests over ad hoc wiring elsewhere.
- Add or update the module README when behavior, routes, or hook surfaces change.
- Keep committed docs and code in English.

## Module index

| Module | Main purpose |
| :--- | :--- |
| `core` | Domain models, base routes, middleware, global config, shared client boot |
| `note` | Dynamic note rendering route and note-specific layouts |
| `editor` | Writer route and editor UI integrations |
| `writer-toolbar` | Design controls injected into the editor toolbar slot |
| `launcher` | Command-palette views, actions, and search store |
| `graft` | Global selection toolbar mount |
| `graft-cite` | Quote/cite actions via launcher and graft hooks |
| `upload-system` | Global drag-and-drop upload UI and actions |
| `api` | API endpoint route declarations (`/api/*`) |
| `billing` | Stripe checkout/portal actions and webhook route |
| `domain-extended` | Advanced domain-related actions |
| `moderator` | Moderation action surface |
| `export` | Markdown/ZIP export routes and launcher action |
| `raw` | Raw note route and launcher action |
| `continuity` | Last-page tracking and `/resume` route |
| `cdn` | R2-backed `/cdn/[...path]` serving route |
| `static` | Static content routes and well-known endpoints |
| `user-feed` | User RSS feed routes |
| `guide` | Garden guide routes and guide layouts |
| `password-gate` | Frontmatter password-gated rendering assets |
