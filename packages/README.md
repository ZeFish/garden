---
aliases: []
created: 2026-06-14 17:15
modified: 2026-07-08 10:14
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# The Standard

> **The structure. A system of objective rules that makes beauty and
> simplicity the default behavior** — inspired by the industrial rigor and
> timeless clarity of 1970s graphic standards manuals (NASA, EPA, Vignelli).

Standard is not merely a set of tools: it is the rules — file structure, typographic design, photo archiving, code lifecycle — and **@stnd** is their implementation: a modular Astro framework with classical typography, a module system, and edge-first architecture. The founding principle is **tool independence**: applications pass, files and their norms remain.

**The norms are published as books** — Markdown, Vault, Design, Syntax, Photo, Code, plus this framework’s own reference — on the bookshelf at [stnd.build/manual](https://stnd.build/manual). The framework conforms to the books, never the other way around.

**The three respects.** 1. *The author* — professional typography, automatically. 2. *The reader* — speed is respect; instant on the edge.
3. *The world* — efficiency by architecture is an ecological position.

## 📦 Framework Architecture & Presets

Standard is designed as a **micro-framework + opt-in presets**. The only true required framework runner is `@stnd/core` (combined with basic utilities like `@stnd/log` and `@stnd/utils`). Everything else acts as a decoupled, lightweight module.

To prevent configuration boilerplate, these modules are packaged into standard **Presets** (such as `preset-garden` or `preset-standard`). A preset bundles a curated suite of modules that you can take for granted, but under the hood, the core engine doesn’t depend on them—the project does.

### The Orchestrator & Utils (The Core Engine)

| Package | Description |
| :--- | :--- |
| **`@stnd/core`** | The Astro integration orchestrator. Bootstraps the module system, resolves Vite aliases, generates virtual modules, and proxies lifecycle hooks. |
| **`@stnd/log`** | Scoped, colorful logging utility for server and client side. |
| **`@stnd/utils`** | Pure utility functions (strings, dates, CSS verification, unique IDs). |

### Decoupled Modular Packages

These packages hold no weight on the core engine. They are optional extensions that can be loaded individually or bundled via presets:

- **Design & Styles**:
    - `@stnd/styles` — CSS classical typography framework, layout tokens, and golden-ratio grid.
    - `@stnd/fonts` — Curated open-source typefaces.
    - `@stnd/themes` — Theme variations (academic, humanist, calm, etc.).
- **Infrastructure & Features**:
    - `@stnd/server` — Optional server-side utility layer (StandardRoot model, CORS, error handling, session/JWT auth).
    - `@stnd/modules` — Core module system utilities (loaders, dynamic Hook components).
    - `@stnd/client` — Client-side enhancements (keyboard shortcuts, e-ink screen detection, nanostores).
    - `@stnd/ui` & `@stnd/layout` — Reusable components (Svelte/Astro) and page layouts.
    - `@stnd/press` & `@stnd/ingest` — Content parsing, typography engines, and document conversions.
    - `@stnd/launcher` — Universal command palette engine (Svelte).
    - `@stnd/cloudflare` & `@stnd/ai` — Cloudflare bindings, edge image optimizations, and AI endpoints.

---

## 🔀 Import & Layer Rules

To maintain separation of concerns and prevent side effects, modules and utilities are structured into three logical tiers:

```yml
UTILITIES (the base — log, utils)
  ↓ can import: nothing (opinion-free helper libraries)

ORCHESTRATOR (the runner — core)
  ↓ can import: UTILITIES only

MODULES & FEATURES (everything else — styles, server, press, etc.)
  ↓ can import: ORCHESTRATOR, UTILITIES
  ✗ NEVER import: another feature's internal logic (decoupled vertical slices)
```

> **On visual component sharing:** UI components (such as icons in `@stnd/icon` or primitives in `@stnd/ui`) are visual building blocks. It is completely safe and encouraged for modules to import these UI components for rendering. However, features must never import each other’s *business/state logic*. Composing a component is reuse; depending on another feature’s logic is coupling.

---

## 🚧 No Assumption Bleed (behavioral isolation)

The import hierarchy above prevents **static** coupling. This rule prevents the **behavioral** kind — the leak that import rules don’t catch.

> **A shared code path must not bake an assumption that is true for only one app
> or one content source.** Per-app intent is declared in that app’s config;
> shared code stays source-agnostic.

The smell: a global plugin, a default, or a registry entry that *“knows”* where files live, what a URL looks like, or how one app is wired — and then runs for everyone. It works for the app it was written against and silently corrupts the others. (See [ADR-0001](https://stnd.build/manual/adr/0001-image-pipeline): a global image plugin assumed every image was a loose vault file and rewrote Standard Garden’s `/cdn/…` URLs into dead `/assets/vault/…` paths.)

How to stay clean:

- **Declare, don’t assume.** If behavior differs per app, it’s config the app
  sets — not a branch a shared module guesses. Prefer *presence of data = mode*   over a module silently activating.
- **Source-agnostic shared code.** A package processes what it’s given; it does
  not encode where one app’s bytes live or how one app serves them.
- **One owner per concern.** Two passes doing the same job in different places is
  a bleed waiting to happen — collapse them.
- **Fail loud on ambiguity.** A half-declared intent throws with a
  `stnd.build/manual/<slug>` link, never degrades to a silent wrong default.

Litmus test: *would this code do the wrong thing if a different app — with a different content source — imported it unchanged?* If yes, the per-source part belongs in config, not in the shared path.

---

## 📦 The Package Registry

Every package in the framework is fully self-documenting and contains its own detailed specifications, code examples, and configuration guidelines inside its own `README.md`.

| Package | Utility / Purpose | Readme |
| :--- | :--- | :--- |
| `@stnd/account` | User account authentication, state, and credentials module. | [README](account/README.md) |
| `@stnd/ai` | OpenRouter and AI endpoint integrations for Astro. | [README](ai/README.md) |
| `@stnd/art` | Creative canvas and artwork rendering hooks. | [README](art/README.md) |
| `@stnd/bin` | Scaffolding CLI for bootstrapping new gardens and modules. | [README](bin/README.md) |
| `@stnd/client` | Client-side capabilities: gestures, shortcuts, e-ink detection, and nanostores. | [README](client/README.md) |
| `@stnd/cloudflare` | Cloudflare bindings, Pages Functions middleware, and edge image optimizers. | [README](cloudflare/README.md) |
| `@stnd/core` | The primary Astro integration orchestrator and Vite configuration injector. | [README](core/README.md) |
| `@stnd/dom` | Client-side DOM manipulation helpers and hooks. | [README](dom/README.md) |
| `@stnd/fonts` | Curated typography packages and self-hosted font loading modules. | [README](fonts/README.md) |
| `@stnd/icon` | Dynamic SVG parser and responsive icon loader components. | [README](icon/README.md) |
| `@stnd/ingest` | Document processing pipeline: DOCX, PDF, and HTML-to-Markdown ingestion. | [README](ingest/README.md) |
| `@stnd/lab` | Development toolbar application for inspecting CSS tokens. | [README](lab/README.md) |
| `@stnd/launcher` | Svelte command palette launcher and index scanner. | [README](launcher/README.md) |
| `@stnd/layout` | Base layouts: Document meta wraps, base frames, and encryption envelopes. | [README](layout/README.md) |
| `@stnd/loader` | Astro content loader helpers and vault sync integrations. | [README](loader/README.md) |
| `@stnd/log` | Scoped, colorful console logging utility for server and browser environments. | [README](log/README.md) |
| `@stnd/modules` | Core module loaders, vertical slice metadata, and hook components. | [README](modules/README.md) |
| `@stnd/press` | Markdown renderer and classical typography adjustments. | [README](press/README.md) |
| `@stnd/server` | Server context: CORS middleware, HTTP errors, standard models, and i18n detection. | [README](server/README.md) |
| `@stnd/store` | Universal nanostores state management for UI and toasts. | [README](store/README.md) |
| `@stnd/styles` | Base CSS fine-art typography rules, OKLCH colors, and design system tokens. | [README](styles/README.md) |
| `@stnd/themes` | Theme collections and token compilation configurations. | [README](themes/README.md) |
| `@stnd/ui` | Reusable visual primitive components (Astro and Svelte). | [README](ui/README.md) |
| `@stnd/utils` | Side-effect-free helper methods (strings, dates, CSS sanitization). | [README](utils/README.md) |
| `@stnd/views` | Shared visual page views and standard design templates. | [README](views/README.md) |
