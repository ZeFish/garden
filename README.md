# Utopie

> **Start here — whether you are a human or an AI.** This README is the one
> entry point to the monorepo: what's inside, the conventions, and where to go
> next. `CLAUDE.md`, `AGENTS.md`, and `.github/copilot-instructions.md` are just
> tool-specific filenames that point back to this file. One maman, everyone reads it.

**A creative studio monorepo — the Standard Framework and every project built upon it.**

---

## The Story

This repository is the work of a former PHP/ActionScript web developer who spent 15 years as a freelance photographer, automated his house with ESP32s, and never quite let go of the geek inside.

Francis and his wife — an orthopédagogue in Québec — are building **L'art d'enseigner**, a homeschooling enterprise to help parents understand how their children learn. They're also homeschooling their own kids. The website was the first thing to build.

Along the way, a personal **digital garden** project (Standard Garden) demanded better tools. So a framework was born — **Standard** (`@stnd/*`) — because building with it feels like playing with Lego bricks: modular, composable, and fun. The framework turned the whole thing into something that might scale beyond what one person could endure alone.

The stack: Astro, Svelte 5, Cloudflare. The philosophy: respect the author, respect the reader, respect the planet.

---

## What's Inside

This monorepo holds **two things**:

1. **The Standard Framework** (`packages/`) — A modular Astro framework providing classical typography, a module system, and edge-first architecture.
2. **Applications** (`apps/`) — Websites, desktop apps, plugins, and experiments built on (or alongside) Standard.

---

## Conventions (humans + agents)

The rules that keep this place coherent. Agents honor them; humans see exactly
what I ask of the agents — transparency by design.

**Working with Francis**

- **Français** with Francis; code and published docs in **English**.
- **Document only what exists** — verify each claim in the code before writing it.
- **No naming spirals**: one product (the Garden); `::` names chapters, never products.
- Test every idea against the **four invariants**: beauty is default · friction is the enemy · the file is yours · sustainable by architecture.
- End of a significant session: `pnpm journal "summary"`, then update the touched app's `STATE.md`.

**The Golden Rule of Naming** — _Universal vs. Unique_

- Unique concept (a new experience) → a proper, poetic name (`module`, `garden`).
- Technical utility → the industry-standard name (`@stnd/styles`, not `design`).

**Architecture (non-negotiable)**

1. No backward compatibility, no shims, no legacy aliases — we are pre-release.
2. DRY — reuse before you write; helpers go in the proper file, never inline.
3. `.astro` files hold no logic — only model usage and template rendering.
4. Vertical-slice modules: every feature self-contained under `modules/`; cross-module imports use the `@modules/` alias, never relative climbs.
5. `src/` is minimal — only Astro-mandated files + dev artifacts; all app code lives in `modules/`.
6. Files marked `// @agents lock true` need explicit permission to change.
7. Every fatal error gets a doc page on stnd.build, linked from its log message.
8. Verify with `pnpm build` in the touched app. **Never** put secrets in `wrangler.toml` (tracked) — `.dev.vars` local, `wrangler secret put` prod.

For any **Standard** project task, read the "you are here" first: `vault/Atelier/Standard/IA — Onboarding.md` (the project map, FR), `apps/stnd.gd/STATE.md` (the app's current state), and `vault/Atelier/Standard/st-tasks.md` (the live task hub — what's left + the running bug list).

---

## 📦 The Applications (`apps/`)

### L'art d'enseigner — The Business

| App                          | What                                                                                                                                   | Status                               |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------- |
| **`apps/ade/`**              | The actual business website. Services, chroniques (blog), formations (courses), boutique, testimonials. Built on `@stnd/core`.         | **Active** — Production              |
| **`apps/ade-desktop/`**      | Svelte + Tauri offline version. Parents can download content when internet is poor — traveling families, parental controls, WiFi down. | **Experimental**                     |
| **`apps/ade/modules/apps/`** | Mini-apps inside ADE that will become purchasable resources and exercises for parents.                                                 | **Experimental** — Concept validated |

### Standard::Garden — The Platform

| App                       | What                                                                                                                                                                                                                                                | Status                  |
| :------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------- |
| **`apps/stnd.gd/`**       | The app that started everything. A digital garden platform born from Obsidian frustration — no tool in the market respects the author and just shows a note without filling the brain with dopamine. Paste text, get a beautiful URL in 10 seconds. | **Active** — Production |
| **`apps/stnd-obsidian/`** | The Obsidian plugin for Standard::Garden. Currently the **"official app"** — the bridge that removes friction to publish online. First funnel. Notion funnel planned next. Includes Standard Chisel (CSS snippet manager).                          | **Active**              |
| **`apps/stnd-mac/`**      | A Swift tray icon experiment. Drag-and-drop files onto the macOS menu bar to upload to Standard::Garden.                                                                                                                                            | **Experimental**        |

### Standard Framework — The Homepage

| App                    | What                                                                                                                                                                                                                                                                    | Status     |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------- |
| **`apps/stnd.build/`** | Homepage for the `@stnd/*` framework. Eventually open source, so having a proper home matters. Also serves as: playground pages for testing components, and documentation for fatal errors (each error logs a link to an explanation page with the what, why, and how). | **Active** |

### Personal & Utility

| App                        | What                                                                                                                                                                                       | Status                      |
| :------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------- |
| **`apps/dashboard/`**      | Personal Tauri + Svelte experiment. A dashboard app to play with window transparency and desktop UI — exploring how far you can chisel an app to look and feel beyond the browser sandbox. | **Experimental** — Personal |
| **`apps/pellicule/`**      | Native macOS menu-bar app. Watches a folder (e.g. a Lightroom export destination), moves new photos into `Kernel/attachments/`, and appends their embed to the daily note `Logs/yymmdd.md`. | **Experimental** — Personal |
| **`apps/webhook-worker/`** | A Cloudflare Worker to eventually give a "Deploy" button inside Notion, so Francis's wife can update the site without touching code.                                                       | **Experimental**            |

---

## 📦 The Standard Framework (`packages/`)

Standard is a **modular Astro framework for building beautiful websites**. It provides classical typography, a module system, and edge-first infrastructure. Building with it feels like Lego — snap pieces together and everything just works.

### The Pillars

| Package            | What                                                                                                                                                                                                   | Status   | Notes                             |
| :----------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- | :-------------------------------- |
| **`@stnd/core`**   | **THE ORCHESTRATOR.** The Astro integration that bootstraps the module system, registers Vite aliases, injects styles, orchestrates middleware, and provides the Hook portal system.                   | **Core** | ⭐ Deserves its own documentation |
| **`@stnd/styles`** | **THE DESIGN SYSTEM.** Golden ratio, Swiss grid, OKLCH color, typographic scale, baseline rhythm, prose layout, dark mode, print styles, e-ink support.                                                | **Core** | ⭐ Deserves its own documentation |
| **`@stnd/press`**  | **THE CONTENT ENGINE.** Markdown rendering with typography transforms. Document conversion from DOCX, PDF, HTML, and RTF. Smart quotes, proper dashes, fractions — 500 years of typographic tradition. | **Core** | ⭐ Deserves its own documentation |
| **`@stnd/server`** | Server infrastructure. `StandardRoot`, `StandardModel`, JWT authentication, sessions, CORS, error handling, i18n.                                                                                      | **Core** |                                   |

### Authentication & Identity

| Package             | What                                                                                              | Status     |
| :------------------ | :------------------------------------------------------------------------------------------------ | :--------- |
| **`@stnd/account`** | Better Auth wrapper. Account management, passkeys, Kysely D1 adapter. The framework's auth layer. | **Active** |

### UI & Presentation

| Package              | What                                                                                                                                                       | Status                 |
| :------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- |
| **`@stnd/ui`**       | UI component library. Dropdown, combobox, dialog manager, shared Astro/Svelte components.                                                                  | **Active**             |
| **`@stnd/layout`**   | Base boilerplate layouts. Meta tags, Open Graph, Schema.org, favicons — the invisible infrastructure of a well-made page.                                  | **Active**             |
| **`@stnd/launcher`** | Universal command palette engine (Svelte 5 runes). Used everywhere across apps.                                                                            | **Active**             |
| **`@stnd/views`**    | Different views for the launcher. Might eventually merge into `@stnd/launcher` as a subfolder.                                                             | **Active** — May merge |
| **`@stnd/icon`**     | Icon system. Phosphor (`ph`) by default, MingCute for ADE. File-based SVGs with Iconify fallback.                                                          | **Work in progress**   |
| **`@stnd/fonts`**    | Self-hosted typefaces as module manifests. Inter, Instrument Sans, IBM Plex Mono, Kalice, Cargo Diatype, and many more. A curated collection to play with. | **Active**             |
| **`@stnd/themes`**   | Temperaments: Humanist, Technical, Editorial, Academic, International, Gallery. Each a complete design system. A real playground.                          | **Active**             |

### Browser & Client

| Package            | What                                                                                                   | Status     |
| :----------------- | :----------------------------------------------------------------------------------------------------- | :--------- |
| **`@stnd/client`** | Browser utilities. Keyboard shortcuts, touch gestures, clipboard, deep links, stores, e-ink detection. | **Active** |
| **`@stnd/store`**  | Framework store helpers and utilities.                                                                 | **Active** |

### Content & Data

| Package             | What                                                                                                                                                                         | Status                    |
| :------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| **`@stnd/modules`** | All built-in modules the framework offers: confetti, toast, lab, launcher, themes, fonts, keyboard, gestures, math, mermaid, p5, image-zoom, sitemap, robots, RSS, and more. | **Active**                |
| **`@stnd/loader`**  | Custom content collection loader. Currently only supports Notion as a source.                                                                                                | **Active**                |
| **`@stnd/ingest`**  | Utilities to import anything and convert to Markdown. Feels more like an app need than a framework feature — might move into `stnd.gd`.                                      | **Active** — May relocate |

### Tooling & Dev

| Package           | What                                                                                                      | Status     |
| :---------------- | :-------------------------------------------------------------------------------------------------------- | :--------- |
| **`@stnd/bin`**   | CLI helper for creating new websites and modules from templates.                                          | **Active** |
| **`@stnd/log`**   | Framework's scoped structured logging (server + client).                                                  | **Active** |
| **`@stnd/lab`**   | The lab panel. A live CSS token inspector that we love to play with.                                      | **Active** |
| **`@stnd/utils`** | Shared pure utility functions: slugify, deepMerge, formatDate, excerptWords, validateEmail, and 80+ more. | **Active** |

### Creative

| Package         | What                                                                                                              | Status            |
| :-------------- | :---------------------------------------------------------------------------------------------------------------- | :---------------- |
| **`@stnd/art`** | New kid in town. Modular generative art (p5.js). Currently used for avatar creation, but has much more potential. | **New** — Growing |

### Legacy / Under Review

| Package                | What                                                  | Status                               |
| :--------------------- | :---------------------------------------------------- | :----------------------------------- |
| **`@stnd/ai`**         | OpenRouter AI integration module. Not currently used. | **Unused** — May remove              |
| **`@stnd/cloudflare`** | Old Cloudflare integration utilities.                 | **Legacy** — Will remove after audit |

---

## 🏗️ Architecture

### The Three Layers

```
┌─────────────────────────────────────────────────────────┐
│  APPS (apps/)                                           │
│  stnd.gd, ade, stnd.build, ade-desktop, stnd-obsidian  │
│  Each app: astro.config + modules/ + minimal src/       │
├─────────────────────────────────────────────────────────┤
│  STANDARD FRAMEWORK (packages/)                         │
│  @stnd/core orchestrates everything                     │
│  @stnd/styles provides the design system                │
│  @stnd/press provides the content engine                │
│  @stnd/server provides the server infrastructure        │
│  + account, ui, launcher, fonts, themes, icon, etc.     │
├─────────────────────────────────────────────────────────┤
│  INFRASTRUCTURE                                         │
│  Cloudflare (Pages, D1, R2, KV, Vectorize, Workers)     │
│  Astro (SSR, View Transitions, Content Collections)     │
│  Svelte 5 (Runes mode for interactive islands)          │
│  Tauri 2.0 (Desktop apps)                               │
└─────────────────────────────────────────────────────────┘
```

### How an App Uses Standard

```javascript
// astro.config.mjs — This is all you need
import standard from "@stnd/core";

export default defineConfig({
  integrations: [
    standard({
      moduleLoad: [
        "@stnd/modules/launcher",
        "@stnd/fonts/inter",
        "@stnd/modules/themes",
      ],
    }),
  ],
});
```

This single integration:

1. **Scans `modules/`** — Discovers and loads all module manifests
2. **Configures Vite** — Sets up `@stnd/*` and `@modules/` aliases
3. **Injects the design system** — CSS tokens, typography, grid
4. **Orchestrates middleware** — Chains middleware from all modules by priority

### The Module System

Every feature is a **vertical slice** in `modules/`:

```
apps/my-app/modules/
├── core/              # 🦴 Foundation (models, layouts, client boot)
│   ├── index.module.js
│   ├── models/
│   ├── layouts/
│   ├── routes/
│   └── client/
├── feature-a/         # Feature module (removable)
│   ├── index.module.js
│   ├── routes/
│   └── styles/
└── launcher/          # Command palette
```

**Litmus test**: Delete the folder — does the site crash?

- **YES** → Core module. Handle with care.
- **NO** → Feature module. Should be safely removable.

---

## 🎨 Design Philosophy

### The Three Pillars

1. **Respect for the Author** — Professional typography applied automatically. Swiss Grid. Golden Ratio. Your mom's recipe looks like a cookbook.
2. **Respect for the User** — Don't waste their time. Speed is respect. 10 seconds from thought to URL.
3. **Respect for the World** — Efficient code on the edge is ecological stewardship. 10,000 users for <$200/month.

### Physical Metaphors

We talk about code like a place you visit, not abstract computer science:

| Code       | Metaphor        | Why                             |
| :--------- | :-------------- | :------------------------------ |
| Background | **Paper**       | The surface where thoughts rest |
| Text color | **Ink**         | The permanent mark of content   |
| Accent     | **Signal**      | Where attention flows           |
| Border     | **Rule**        | Structural division             |
| Theme      | **Temperament** | The DNA of content              |

### The Six Temperaments

Users don't pick themes. We apply the right design automatically:

1. **International** — Swiss minimalism (Inter)
2. **Technical** — Graph paper, monospace (IBM Plex Mono)
3. **Humanist** — Warm serifs, cream paper (Garamond)
4. **Editorial** — Newspaper authority, drop caps (Source Serif)
5. **Academic** — Scholarly, sidenotes, journal-style
6. **Gallery** — Invisible UI, museum-style

---

## 🚀 Getting Started

```bash
# Install dependencies
pnpm install

# Standard Garden (port 8089)
cd apps/stnd.gd && pnpm dev

# L'art d'enseigner (port 8083)
cd apps/ade && pnpm dev

# Build
cd apps/stnd.gd && pnpm build
```

**Requirements**: Node.js ≥ 18.14, pnpm

---

## 🛠️ Dev environment (this machine)

For agents working here: Node `v25`, **pnpm** (`/opt/homebrew/bin/pnpm`, aliased `p`),
Python 3.14. Editor: **Zed**. Shell: **fish** with `eza` (`ll`/`ls`/`lt`), `bat` (`cat`),
`zoxide` (`z`), `yazi` (`y`). Prefer modern CLIs: `fd`, `rg`, `fzf`, `jq`, `gh`,
`lazygit`, `httpie`, `ffmpeg`, `imagemagick`, `tesseract`. The `obsidian` command
adds notes to the vault.

---

## 📚 Where to go next

This repo has **one kind of entry point: the nearest `README.md`.** Start there,
it routes you onward. Everything else is either a pointer (the AI-tool filenames)
or one of these:

| Need | Go to |
| :--- | :--- |
| **What does this package/app do, and how?** | that folder's `README.md` — start at the nearest one |
| **Where is an app's work _right now_?** | `apps/<app>/STATE.md` — the volatile snapshot. (Packages have none: they're stable, so a README is enough. Apps churn, so they get a STATE.) |
| **What got done lately?** | the journal — `pnpm journal "…"` appends to the vault's daily notes |
| **The Standard project map (FR, the warm version)** | `vault/Atelier/Standard/IA — Onboarding.md` |
| **Framework manual, architecture, the story** | published at **stnd.build** — source in `vault/Atelier/Kernel/Manual/` |

> `AGENTS.md` / `CLAUDE.md` / `.github/copilot-instructions.md` only exist because
> AI tools auto-load those exact filenames. They point here. Never put real
> content in them — one source, zero drift.

---

> _"A well-made tool doesn't apologize for its purpose. It simply serves it with quiet dignity."_
