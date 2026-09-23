---
title: stnd.gd modules
last_audited: 2026-09-23
audit_interval_days: 90
next_audit: 2026-12-22
audit_priority: 5
publish: false
---

# Standard Garden Module Architecture

This folder houses the vertical-slice feature architecture of Standard Garden (`apps/stnd.gd`).

Every feature is encapsulated as a vertical slice: its routes, actions, UI components, client scripts, styles, and local helpers live together in one dedicated folder. The application is assembled declaratively by the Standard module loader (`@stnd/core`), which discovers all `index.module.{js,ts}` manifests and binds them into Astro.

## Architectural Invariants & Laws

1. **One-Way Dependency Flow (Law #4)**: Feature modules only import from the foundation spine (`modules/core/`) or `@stnd/*` packages. Feature modules never import from sibling feature modules directly.
2. **Minimal `src/` (Law #5)**: Application code lives in `modules/`. `src/` is kept completely minimal.
3. **No Business Logic in `.astro` Files (Law #3)**: All database interactions, queries, mutations, and domain calculations live in domain models (`modules/core/models/`) or action handlers (`actions.ts`). `.astro` components only handle rendering and prop pass-through.
4. **Standard Manifests**: Every module exports a manifest from `index.module.js` or `index.module.ts`.
5. **Architectural Verification**: Boundary rules are verified by `pnpm boundaries` (`dependency-cruiser`).

## Comprehensive Module Registry (24 Modules)

| Module | Classification | Manifest | Routes | Actions | Hooks / Extensions | Main Responsibility |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `core` | Foundation Spine | `index.module.js` | `/`, `/@username`, `/daily`, `/random`, `/profile`, `/connect/*`, `/terms`, `/privacy`, `/404` | `./models/actions.ts` | `middleware`, `stnd:client` (DialogManager), styles, boot script | Domain models (Root, User, Author, Note, Garden), core layouts, auth middleware, global config |
| `api` | Feature | `index.module.ts` | `/api/*` (me, publish, attachments, og, ai) | — | — | Edge REST API endpoints for clients, Obsidian sync, and AI helpers |
| `billing` | Feature | `index.module.js` | `/api/webhooks/stripe` | `./actions.ts` | — | Stripe subscription lifecycle, checkout sessions, customer portal, tier management |
| `cdn` | Feature | `index.module.ts` | `/cdn/[...path]` | — | — | R2 asset delivery proxy with cache headers sitting behind Cloudflare Images |
| `continuity` | Feature | `index.module.js` | `/resume` | — | `scripts` (tracker), `launcher:action` (`::resume`) | Client-side last-page tracking and instant reading session resumption |
| `domain-extended` | Feature | `index.module.js` | — | `./actions.ts` | — | Custom domain verification and Cloudflare for SaaS custom hostnames |
| `editor` | Feature | `index.module.js` | `/writer/[...slug]` | — | — | Web writing environment, CodeMirror editor, and note editing interface |
| `export` | Feature | `index.module.js` | `/[...slug]/md`, `.md`, `.txt` | — | `launcher:action` (`::export*`) | Markdown file downloads and ZIP archives with attachments |
| `gallery` | Feature | `index.module.js` | — | — | `scripts` (selection), `styles`, `note:render` (server hook) | Photo essay interaction, multi-photo selection rings, and batch ZIP downloads |
| `graft` | Feature | `index.module.js` | — | — | `stnd:client` (GraftToolbar) | Floating selection toolbar mounted on the garden reading surface |
| `graft-cite` | Feature | `index.module.js` | — | — | `launcher:action` (`::cite`), `graft:action` (Quote) | Wikilink citation creation and quote grafting into new notes |
| `guide` | Feature | `index.module.js` | `/guide`, `/guide/[...slug]` | — | — | User documentation, philosophy essays, and getting-started manual |
| `launcher` | Feature | `index.module.js` | — | `store` (search, askPrompt) | `launcher:view` (10 views), `launcher:action` (8 action bundles) | Command Palette (`Cmd+K` / `::`), note search, settings, and modal views |
| `moderator` | Feature | `index.module.js` | — | `./actions.ts` | — | Abuse reporting, moderation queue oversight, and content moderation |
| `mycelium` | Feature | `index.module.js` | `/mycelium` | `./actions.ts` | — | Public garden discovery feed, graph exploration, and topic filtering |
| `note` | Feature | `index.module.js` | `/[...slug]` | — | `scripts` (note-route-actions) | Dynamic note presentation, Press rendering, table of contents, backlinks |
| `password-gate` | Feature | `index.module.js` | — | — | `scripts`, `styles`, `note:render` (server hook) | Frontmatter `password:` gate keeping encrypted/private notes secure |
| `pro` | Feature | `index.module.js` | `/pro` | — | — | Standard Pro subscription marketing showcase and feature comparison |
| `raw` | Feature | `index.module.js` | `/[...slug]/raw` | — | `launcher:action` (`::raw`) | Minimal raw markdown browser view with correct content-type |
| `rss` | Feature | `index.module.js` | `/rss.xml` | — | — | RSS 2.0 feed of published articles sourced from the author's vault |
| `static` | Feature | `index.module.ts` | `/standard`, `/obsidian`, `/.well-known/*`, etc. | — | — | Fixed marketing pages and well-known protocol endpoints |
| `upload-system` | Feature | `index.module.js` | — | `./actions.ts` | `stnd:client` (GlobalDropZone) | Global drag-and-drop file upload zone, R2 storage, dedup hashing |
| `user-feed` | Feature | `index.module.ts` | `/feed/@[username].xml` | — | — | Dynamic per-gardener RSS feeds generated from published D1 notes |
| `writer-toolbar` | Feature | `index.module.js` | — | — | `hooks: editor-toolbar` | Extension slot for modular editor toolbar buttons and controls |
