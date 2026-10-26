---
title: Standard
aliases: []
created: 2026-06-14 17:15
modified: 2026-07-18 23:35
audit_interval_days: 90
audit_priority: 4
cssclasses:
  - standard
  - full-width
last_audited: 2026-07-14
maturity: tree
mode: read
next_audit: 2026-10-12
publish: false
status: active
tags:
  - project
  - stnd
  - framework
theme: maker
type: project
visibility: private
---

# The Standard

> **The structure.** The framework, the rules, and the maintenance surface that keep the whole ecosystem coherent over time.

Standard is the implementation layer of the Utopie ecosystem: a family of `@stnd/*` packages, shared design rules, and publishing norms that let the same ideas travel from the Vault to the Garden, the Manual, plugins, and apps without drift. This page is the umbrella project note for that work, so the framework has a real home inside Obsidian instead of being scattered across package READMEs alone.

The norms are published as books on [stnd.build/manual](https://stnd.build/manual). The packages conform to the books, the apps consume the packages, and this page is where the framework itself gets reviewed, prioritized, and cared for.

## Where it’s at — now

**Active, broad, and already structural.** Standard is no longer a loose pile of packages; it is the system layer under the monorepo. `@stnd/core` orchestrates apps, `@stnd/styles` and `@stnd/themes` carry the visual law, and the surrounding packages provide the publishing, data, launcher, UI, ingest, and edge layers that make the ecosystem portable.

Today, the framework already powers the live Garden, the public Manual, the Obsidian note-design system, and multiple product experiments. The current need is no longer *invent Standard*; it is *maintain Standard intentionally* — package by package, README by README, audit by audit.

## Care board

> [!info]
> This is the framework’s maintenance cockpit. Package notes stay the source of truth; this page aggregates them so the Standard can be reviewed like a real project.

### Packages

```base
filters:
  and:
    - note.type == "package"
formulas:
  package: file.asLink(title)
views:
  - type: table
    name: Packages
    order:
      - formula.package
      - maturity
      - status
      - last_audited
      - next_audit
    sort:
      - property: formula.package
        direction: ASC
      - property: next_audit
        direction: ASC
      - property: status
        direction: ASC
      - property: title
        direction: ASC
    columnSize:
      formula.package: 214
      note.status: 146
      note.maturity: 178
      note.last_audited: 196
      note.next_audit: 110

```

### Open framework tasks — ordered

> [!tip]
> This keeps the current README-native task system, but makes the queue readable at a glance. Tasks are surfaced by `priority::` first, then the full package backlog remains below.
> Priority direction: `5 = highest urgency`, `1 = lowest urgency / nice-to-have`.

#### Hot queue — priority 5

```tasks
not done
path includes packages
description includes [priority:: 5]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Working queue — priority 4

```tasks
not done
path includes packages
description includes [priority:: 4]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Backlog — priority 3

```tasks
not done
path includes packages
description includes [priority:: 3]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Maintenance queue — priority 2

```tasks
not done
path includes packages
description includes [priority:: 2]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Nice-to-have queue — priority 1

```tasks
not done
path includes packages
description includes [priority:: 1]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Full framework backlog

```tasks
not done
path includes packages
hide toolbar
hide postpone button
hide edit button
group by path
sort by description
```

## What’s next — open

- [x] Add audit frontmatter to the remaining package READMEs so the care board can sort the whole framework by review date instead of only a subset. [priority:: 4] [token_scale:: 3] [created:: 2026-07-14] [area:: audit]
- [x] Expand the thin package READMEs (`@stnd/art`, `@stnd/dom`, `@stnd/workshop`, `@stnd/views`, `@stnd/layout`, `@stnd/loader`, `@stnd/ai`, `@stnd/client`, `@stnd/server`, `@stnd/cloudflare`, `@stnd/icon`, `@stnd/utils`) so the Manual and the package registry stop feeling uneven. [priority:: 4] [token_scale:: 4] [created:: 2026-07-14] [area:: docs]
- [x] Verify the loader family after the npm-safe rename (`@stnd/loader-vault`, `@stnd/loader-notion`) so docs, release wiring, and package expectations all stay aligned. [priority:: 4] [token_scale:: 3] [created:: 2026-07-14] [area:: release]
- [ ] Define the preset matrix more explicitly (`core` vs curated presets like Garden / Standard) so package boundaries stay readable for humans and agents. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: architecture]
- [ ] Fold `@stnd/views` into `packages/launcher` (its views are built only for the launcher, not bare-HTML primitives like `@stnd/ui`) — or rename it to say what it really is. Decide, then execute in one pass (law #1: no compat aliases). [priority:: 3] [token_scale:: 3] [created:: 2026-07-15] [area:: architecture]
- [ ] Rename `@stnd/modules` — it’s the curated library of drop-in feature modules (*“the plugin directory”*), while the module *mechanism* lives in `@stnd/core` (*“WordPress itself”*); the current name reads as if it were the mechanism. Candidate names: `@stnd/kit`, `@stnd/features`, `@stnd/catalog`. [priority:: 3] [token_scale:: 4] [created:: 2026-07-15] [area:: architecture]

## How it works — reference

### The four layers

```yml
Layer 3: User overrides
  Per-note frontmatter tokens and app-level intent

Layer 2: Themes
  `@stnd/themes` tokens, palettes, and moods compiled once for every surface

Layer 1: Adapters
  App-specific DOM mapping (`.stnd-adapter`) without design decisions baked in

Layer 0: Framework
  `@stnd/*` packages carrying the design law, orchestration, and shared primitives
```

### Import rules

```yml
UTILITIES
  ↓ import nothing

ORCHESTRATOR
  ↓ imports utilities only

FEATURES / MODULES
  ↓ import orchestrator + utilities
  ✗ never import another feature's internal business logic
```

The rule is simple: shared code must stay source-agnostic, app intent must be declared instead of guessed, and the framework must fail loud when an assumption would silently leak from one app into another.

## Package registry

Every package remains self-documenting through its own `README.md`; this table is the map, not the replacement.

| Package | Utility / Purpose | Readme |
| :--- | :--- | :--- |
| `@stnd/account` | User account authentication, state, and credentials module. | [README](account/README.md) |
| `@stnd/ai` | OpenRouter and AI endpoint integrations for Astro. | [README](ai/README.md) |
| `@stnd/art` | Creative canvas and artwork rendering hooks. | [README](art/README.md) |
| `@stnd/cli` | Scaffolding CLI for bootstrapping new gardens and modules. | [README](cli/README.md) |
| `@stnd/client` | Client-side capabilities: gestures, shortcuts, e-ink detection, and nanostores. | [README](client/README.md) |
| `@stnd/cloudflare` | Cloudflare bindings, Pages Functions middleware, and edge image optimizers. | [README](cloudflare/README.md) |
| `@stnd/core` | The primary Astro integration orchestrator and Vite configuration injector. | [README](core/README.md) |
| `@stnd/dom` | Client-side DOM manipulation helpers and hooks. | [README](dom/README.md) |
| `@stnd/fonts` | Curated typography packages and self-hosted font loading modules. | [README](fonts/README.md) |
| `@stnd/icon` | Dynamic SVG parser and responsive icon loader components. | [README](icon/README.md) |
| `@stnd/ingest` | Document processing pipeline: DOCX, PDF, and HTML-to-Markdown ingestion. | [README](ingest/README.md) |
| `@stnd/workshop` | Development toolbar application for inspecting CSS tokens. | [README](workshop/README.md) |
| `@stnd/launcher` | Svelte command palette launcher and index scanner. | [README](launcher/README.md) |
| `@stnd/layout` | Base layouts: document meta wraps, base frames, and encryption envelopes. | [README](layout/README.md) |
| `@stnd/loader` | Astro content loader helpers and vault sync integrations. | [README](loader/README.md) |
| `@stnd/log` | Scoped, colorful console logging utility for server and browser environments. | [README](log/README.md) |
| `@stnd/mcp` | Model Context Protocol server exposing laws, hooks, CSS tokens, HTML utilities, and compliance audits for AI and humans. | [README](mcp/README.md) |
| `@stnd/modules` | Core module loaders, vertical slice metadata, and hook components. | [README](modules/README.md) |
| `@stnd/press` | Markdown renderer and classical typography adjustments. | [README](press/README.md) |
| `@stnd/server` | Server context: CORS middleware, HTTP errors, standard models, and i18n detection. | [README](server/README.md) |
| `@stnd/store` | Universal nanostores state management for UI and toasts. | [README](store/README.md) |
| `@stnd/styles` | Base CSS fine-art typography rules, OKLCH colors, and design system tokens. | [README](styles/README.md) |
| `@stnd/themes` | Theme collections and token compilation configurations. | [README](themes/README.md) |
| `@stnd/ui` | Reusable visual primitive components (Astro and Svelte). | [README](ui/README.md) |
| `@stnd/utils` | Side-effect-free helper methods (strings, dates, CSS sanitization). | [README](utils/README.md) |
| `@stnd/views` | Shared visual page views and standard design templates. | [README](views/README.md) |
