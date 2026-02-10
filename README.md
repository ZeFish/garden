# Standard Garden

> **🤖 AI Agents:** Read [`AGENTS.md`](./AGENTS.md) first. It is the single source of truth for this entire project — architecture, rules, patterns, file locations, everything.

**A monorepo containing the Standard Framework and every application built upon it.**

This repository holds two things:

1. **Standard** (`@stnd/*`) — A modular Astro framework for building beautiful websites with classical typography, a module system, and edge-first architecture.
2. **Applications** — The websites and tools built on Standard.

---

## 🗂️ Repository Structure

```
Standard-Garden/
├── packages/              # The Standard Framework (@stnd/*)
│   ├── astro/             # @stnd/astro — The Astro integration orchestrator
│   ├── core/              # @stnd/core — StandardRoot, StandardModel, auth, CORS, errors, i18n
│   ├── modules/           # @stnd/modules — Module system (loader, virtual modules, Hook)
│   ├── design/            # @stnd/styles — CSS framework (golden ratio, Swiss grid, OKLCH)
│   ├── press/             # @stnd/press — Markdown rendering + typography engine
│   ├── client/            # @stnd/client — Browser utilities (keyboard, gestures, clipboard, stores)
│   ├── launcher/          # @stnd/launcher — Universal command palette (Svelte 5)
│   ├── compo/             # @stnd/ui — Shared Astro/Svelte components
│   ├── layout/            # @stnd/layout — Base layouts (Base.astro, Meta.astro)
│   ├── cloudflare/        # @stnd/cloudflare — Cloudflare integration
│   ├── ai/                # @stnd/ai — AI integration (OpenRouter)
│   ├── utils/             # @stnd/utils — Pure utility functions (slugify, dates, deep merge)
│   ├── log/               # @stnd/log — Structured scoped logging
│   ├── fonts/             # @stnd/fonts — Self-hosted typeface modules
│   ├── themes/            # @stnd/themes — Temperaments (humanist, technical, editorial, etc.)
│   ├── lab/               # @stnd/lab — Dev tools (live CSS inspector)
│   └── bin/               # @stnd/cli — Terminal publishing command
│
├── apps/                  # Applications built on Standard
│   ├── stnd.gd/           # Standard Garden (standard.garden / stnd.gd)
│   ├── ade/               # L'art d'enseigner (lartdenseigner.com)
│   ├── obsidian/          # Standard Garden Obsidian plugin
│   ├── desktop/           # Desktop app (experimental)
│   └── macos/             # macOS app (experimental)
│
├── scripts/               # Monorepo-level dev scripts
├── AGENTS.md              # AI agent collaboration guide
├── ATLAS.md               # Design philosophy and metaphors
└── pnpm-workspace.yaml    # Workspace configuration
```

---

## 📦 The Standard Framework (`packages/`)

Standard is a framework that gives you classical typography, a module system, and edge-ready infrastructure out of the box. The goal: add `@stnd/astro` to any Astro project and immediately get a beautiful, well-architected website where you only write the HTML structure and domain logic.

**Full documentation**: [`packages/README.md`](./packages/README.md)

### Import Hierarchy (Strict)

```
SHARED (pure utilities — imports nothing)
  @stnd/utils, @stnd/log, @stnd/styles, @stnd/fonts, @stnd/themes

CORE (infrastructure — imports SHARED only)
  @stnd/core, @stnd/modules, @stnd/astro

FEATURES (capabilities — imports CORE + SHARED, never each other)
  @stnd/press, @stnd/client, @stnd/launcher, @stnd/ui,
  @stnd/layout, @stnd/cloudflare, @stnd/ai
```

### How It Works

```javascript
// astro.config.mjs — This is all you need to start
import standard from "@stnd/astro";

export default defineConfig({
  integrations: [
    standard({
      // Gold standard modules load automatically:
      //   styles, robots, headers, manifest, sitemap, @stnd/fonts/inter
      // Just add your own on top:
      moduleLoad: [
        "@stnd/modules/rss",
        "@stnd/fonts/kalice",
        "@stnd/themes/editorial",
      ],
    }),
  ],
});
```

This single integration:
1. **Bootstraps the module system** — Scans `modules/` and loads definitions
2. **Configures Vite** — Sets up `@stnd/*` and `@modules` aliases, virtual modules, and styling
3. **Injects the design system** — Makes CSS tokens, typography, and grid available
4. **Orchestrates middleware** — Chains middleware from all loaded modules

### The Module System

Every feature is a **vertical slice** — a *module* (a self-contained section of the application). Routes, styles, components, middleware, and actions live in one folder, importable via the `@modules` alias:

```javascript
// modules/my-feature/index.module.js
export default {
  id: "my-feature",
  name: "My Feature",
  routes: [{ path: "/feature", entrypoint: "./routes/index.astro" }],
  styles: ["./styles/feature.scss"],
  middleware: [{ entrypoint: "./middleware.ts", order: -50 }],
  actions: "./actions.ts",
};
```

```javascript
// Any file in any module can import from the root (foundation) via @modules
import { Note } from '@modules/root/models/Note';
import Author from '@modules/root/models/Author';
import Base from '@modules/root/layouts/Base.astro';
```

If you delete the folder, the feature disappears. The app still runs. That's the litmus test.

---

## 🌿 Applications (`apps/`)

### Standard Garden — `apps/stnd.gd/`

**Domains**: standard.garden, stnd.gd

Pastebin for prose. The fastest way from thought to beautiful URL. Paste text, get a gorgeous webpage in 10 seconds. No account needed.

- **Tech**: Astro + Svelte 5 + Cloudflare (D1, R2, Vectorize, Workers)
- **Architecture**: Everything lives in `folio/` (accessible via `@folio/`) — the spine (foundation: models, layouts, client boot), feature folios (API, writer, launcher, pages), and extension folios. The `src/` folder contains only Astro-mandated config files and dev artifacts (tests, migrations, scripts).
- **Key folios**: `spine` 🦴 (Root, Visitor, Garden, Author, Note, layouts, client boot — the foundation), `pages` (routes), `api` (REST endpoints), `writer` (editor), `launcher` (command palette), `press-math/mermaid/p5` (content extensions)

### L'art d'enseigner — `apps/ade/`

**Domain**: lartdenseigner.com

An enterprise website for helping parents with homeschooling. Built by Francis and his wife — an orthopédagogue in Québec. Features chroniques (blog), services pages, a boutique (Gumroad initially, Stripe later), and e-learning (formations).

- **Tech**: Astro + Svelte 5 + Cloudflare (D1, KV)
- **Architecture**: Same folio-based pattern as stnd.gd. Core folio handles middleware, Root, User model, layouts, and routes. Feature folios: chroniques, services, formations, FAQs, testimonials, stripe, video player.
- **Fully independent**: ADE's code is entirely about its own domain — no shared Garden logic leaks in.

### Obsidian Folio — `apps/obsidian/`

One-click publish from Obsidian to Standard Garden. Includes CSS snippet manager (Standard Chisel).

### Desktop & macOS — `apps/desktop/`, `apps/macos/`

Experimental native shells. Early stage.

---

## 🚀 Getting Started

```bash
# Install all dependencies (pnpm workspaces)
pnpm install

# Start Standard Garden dev server (port 8089)
cd apps/stnd.gd && pnpm dev

# Start L'art d'enseigner dev server (port 8083)
cd apps/ade && pnpm dev

# Build an app
cd apps/stnd.gd && pnpm build

# Reset stnd.gd local database
cd apps/stnd.gd && pnpm db:reset:local
```

### Requirements

- **Node.js** ≥ 18.14
- **pnpm** (workspace manager)
- **Wrangler** (for Cloudflare local dev, installed as dependency)

---

## 🏗️ How Apps Are Built on Standard

Both apps follow the same pattern:

1. **`astro.config`** — Imports `@stnd/astro` with folio configuration
2. **`folio/`** — ALL application code lives here as vertical slices (accessible via `@folio/`)
3. **`src/`** — Only Astro-mandated files (`content.config.ts`, `env.d.ts`) and dev artifacts (tests, scripts, migrations)

### The Request Lifecycle

```
HTTP Request
  → Folio middleware (ordered by priority)
    → Root.enter(context)      # Resolves env, db, user session
      → context.locals.root    # Attached for all downstream code
        → Astro page / API endpoint renders
          → Folio hooks fire where needed
```

Each app defines its own `Root` class (extending `StandardRoot` from `@stnd/core`) and its own user model. The Standard Framework provides the scaffolding; the app provides the domain.

### StandardRoot → App Root

```typescript
// App-specific Root extends the framework's StandardRoot
import { StandardRoot } from "@stnd/core";

class Root extends StandardRoot {
  static async enter(context) {
    const root = await super.enter(context);   // env, db, ctx
    root.bucket = root.env?.GARDEN_BUCKET;     // app-specific services
    root.visitor = await Visitor.fromUrl(root, context);  // app-specific user model
    root.garden = await Garden.resolve(root);  // app-specific domain
    return root;
  }
}
```

---

## 📐 Design Philosophy

### Three Pillars

1. **Respect for the Author** — Give their thoughts the dignity of professional typography. Swiss Grid. Golden Ratio. Automatically.
2. **Respect for the User** — Don't waste their time. Speed is respect. 10 seconds from thought to URL.
3. **Respect for the World** — Build sustainably. Efficient code on the edge. 10,000 users for <$200/month.

### The Anti-Rules

- ❌ No backward compatibility layers — ever
- ❌ No shim code — if it's old, it's gone
- ❌ No AI-generated content — we index human creativity, we don't replace it
- ❌ No engagement traps — no infinite scroll, no algorithmic feeds
- ❌ No bloat — if a feature adds friction, vanity, or waste, reject it

### The Six Temperaments

Content-aware design systems applied automatically:

1. **International** — Swiss minimalism (Helvetica/Inter)
2. **Technical** — Graph paper, monospace, safety orange (IBM Plex Mono)
3. **Humanist** — Warm serifs, cream paper (Garamond)
4. **Editorial** — Newspaper authority, drop caps (Source Serif)
5. **Academic** — Scholarly, sidenotes, journal-style
6. **Gallery** — Invisible UI, museum-style

---

## 📚 Documentation

| File | Purpose |
|:-----|:--------|
| [`AGENTS.md`](./AGENTS.md) | **🤖 Start here.** Single source of truth — rules, architecture, patterns, file map. |
| [`ATLAS.md`](./ATLAS.md) | The poetic framework — how the system *feels* |
| [`packages/README.md`](./packages/README.md) | Full Standard Framework documentation |
| [`apps/stnd.gd/folio/README.md`](./apps/stnd.gd/folio/README.md) | Folio system documentation |
| [`apps/stnd.gd/README.md`](./apps/stnd.gd/README.md) | Standard Garden app documentation |

---

## 📄 License

This project is part of the Standard ecosystem.

---

*"A well-made tool doesn't apologize for its purpose. It simply serves it with quiet dignity."*
