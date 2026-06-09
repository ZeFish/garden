# Agent Collaboration Guide

> **🤖 AI Agents: This is your single source of truth.** Read this file before you touch anything.
> Every other doc in the repo (`.github/copilot-instructions.md`, `ATLAS.md`, `README.md`) defers to this file.
> If anything contradicts what's written here, **this file wins.**

Welcome back. This file is your map to the entire Utopie monorepo.

---

## 🗂️ What Is This Repository?

This is the **Utopie** monorepo — the creative studio behind every project. It contains **two things**:

1. **The Standard Framework** (`packages/`) — A modular Astro framework (`@stnd/*`) providing classical typography, a module system, and edge-first infrastructure.
2. **Applications** (`apps/`) — Websites, desktop apps, plugins, and experiments — some built on Standard, some standalone.

### The Story

Francis is a former PHP/ActionScript web dev who spent 15 years as a freelance photographer and never lost the geek inside (automated the house with ESP32s along the way). He and his wife — an orthopédagogue in Québec — are building **L'art d'enseigner**, a homeschooling enterprise to help parents understand how their children learn.

The website came first. Then a personal digital garden project (Standard Garden) demanded better tools. So a framework was born — **Standard** — because building with it feels like Lego bricks: modular, composable, and fun. And because it makes the whole thing scale beyond what one person could endure alone.

**Utopie** (`utopie.studio`) is the creative studio umbrella — the monorepo that houses the framework and every project built on it.

---

## 📜 RULES

### 👑 THE GOLDEN RULE OF NAMING

We follow the **"Universal vs. Unique"** naming philosophy:

1. **Unique Concept? Give it a Proper Name.** If a package creates a new experience or unique product category (e.g., `module`, `garden`), give it a poetic, branded name.
2. **Technical Utility? Use Industry Standards.** If a package performs a standard technical function, use the universal industry name (e.g., `@stnd/styles` instead of `design`, `@stnd/ui` instead of `compo`). This makes the DX invisible and predictable.

### Core Architecture Rules

These are non-negotiable. Every commit must honor them.

1. **No backward compatibility. No shims. No legacy aliases.** If code is old, it's gone. We are pre-release — backward compat is futile and creates spaghetti.
2. **DRY code.** Before writing any method or helper, check if one already exists. If you must create one, put it in the proper file — not inline.
3. **Use Astro native features** as much as possible.
4. **`.astro` files contain no logic.** Only model instance usage and template rendering. Server-side logic lives in model classes and helper files.
5. **Module architecture follows vertical slice.** Each module (feature unit) is self-contained in its own folder under `modules/`. The `@modules` import alias is auto-registered by `@stnd/core` — always use `@modules/` for cross-module imports, never relative paths that climb out of a module.
6. **The `src/` folder is minimal.** Only Astro-mandated files (`content.config.ts`, `env.d.ts`) and dev artifacts (tests, scripts, migrations). ALL application code — routes, layouts, components, middleware, models, styles — lives in `modules/`.
7. **Files marked with `// @agents lock true`** cannot be modified without explicit user permission.
8. **If you detect anything violating these rules, add it to your task list.** Clean architecture is what keeps this project alive.
9. **Always test with `pnpm build`** in the relevant app after making changes.
10. **Document Fatal Errors.** Every fatal error or major configuration issue must have a dedicated documentation page in `apps/stnd.build`. The error message in the log must include a link to this specific page (e.g., `https://stnd.build/actions-not-found`) explaining the "What", "Why", and "How" of the problem.

---

## 🔧 Tech Stack & Infrastructure

### Frontend Stack

| Layer                   | Technology                   | Use                                                         |
| :---------------------- | :--------------------------- | :---------------------------------------------------------- |
| **Rendering**           | Astro                        | App framework (SSR, static generation, content collections) |
| **Interactive Islands** | Svelte 5 (Runes only)        | Client-side interactivity on Astro islands                  |
| **Styling**             | Sass + CSS custom properties | Framework CSS + app-specific styles                         |
| **Builds**              | Vite                         | Module bundling and dev server                              |

### Backend & Infrastructure

| Component           | Technology             | Use                                                   |
| :------------------ | :--------------------- | :---------------------------------------------------- |
| **Hosting**         | Cloudflare Pages       | Astro app deployment (SSR + static)                   |
| **Edge Compute**    | Cloudflare Workers     | Serverless API functions + middleware                 |
| **Database**        | Cloudflare D1 (SQLite) | Primary data store (full-text search with FTS5)       |
| **Object Storage**  | Cloudflare R2          | File uploads, images, documents (zero egress fees)    |
| **Key-Value Store** | Cloudflare KV          | Session caching, feature flags, distributed state     |
| **Vector Search**   | Cloudflare Vectorize   | AI-powered semantic search (backlinks, related notes) |

### Headless CMS & Content

| Component               | Technology      | Use                                                     |
| :---------------------- | :-------------- | :------------------------------------------------------ |
| **Headless CMS**        | Notion API      | Content source for ADE (`apps/ade/`) via `@stnd/loader` |
| **Markdown Processing** | Remark + Rehype | Markdown → HTML with custom plugins                     |
| **Document Conversion** | pandoc          | DOCX, PDF, HTML, RTF → Markdown                         |

### Automation & Email

| Component               | Technology        | Use                                                                 |
| :---------------------- | :---------------- | :------------------------------------------------------------------ |
| **Workflow Automation** | n8n (self-hosted) | `mycelium.ffp.co` — orchestration, integrations, backups, data sync |
| **Email Service**       | Resend API        | Transactional emails (magic links, notifications, digests)          |

### Self-Hosted Infrastructure

| Server          | Hardware                     | Purpose                                              |
| :-------------- | :--------------------------- | :--------------------------------------------------- |
| **pine.ffp.co** | Synology DiskStation DS1821+ | Primary NAS — backups, content storage, media server |
| **deck.ffp.co** | Synology DiskStation DS220+  | Secondary NAS — failover, load balancing, archival   |

Both NAS units run n8n automation services and are connected for redundancy.

### Desktop & Mobile Apps

| App                             | Technology                | Use                                                      |
| :------------------------------ | :------------------------ | :------------------------------------------------------- |
| **Desktop (Experimental)**      | Tauri 2.0 + Svelte        | Cross-platform desktop shell for dashboard + ade-desktop |
| **macOS Native (Experimental)** | Swift                     | Native macOS tray app for Standard::Garden uploads       |
| **Obsidian Plugin**             | JavaScript + Obsidian API | Official publishing bridge for Standard Garden           |

### Services & APIs

| Service           | Use                                                     |
| :---------------- | :------------------------------------------------------ |
| **Cloudflare AI** | LLM capabilities (avatar generation, semantic search)   |
| **OpenRouter**    | LLM provider fallback (`@stnd/ai` — not currently used) |
| **Stripe**        | Payment processing (ADE boutique, future subscriptions) |
| **Resend**        | Email delivery (magic links, newsletters)               |

---

## 🛠️ System Tooling & Environment (Golden Setup)

Cette section documente les outils et la configuration système optimisés pour les agents IA sur cette machine.

### 🚀 Runtimes & Core Tools (Homebrew)

- **Node.js** : `v25.6.1` (Commandes : `node`, `npm`, `npx`)
- **Package Manager** : `pnpm` `v10.28.1` (Chemin forcé : `/opt/homebrew/bin/pnpm`)
- **Python** : `v3.14.2` (Commandes : `python` et `python3` pointent vers Homebrew)

### 📝 Editors & Note Taking

- **Editeur principal** : **Zed**. L'agent doit savoir que c'est l'environnement privilégié.
- **`szed`** : Fonction Fish pour éditer des fichiers système avec les droits `sudo` via Zed.
- **`obsidian`** : Commande personnalisée pour manipuler et ajouter des notes dans le "Digital Garden".

### 🎨 Visual Aliases & Navigation

Le shell `fish` est configuré avec les alias suivants :

- **`ll`** : `eza -l --icons --git -a`
- **`ls`** : `eza --icons`
- **`lt`** : `eza --tree --level=2`
- **`cat`** : `bat` (avec coloration syntaxique)
- **`z` / `zi`** : `zoxide` (navigation intelligente)
- **`p`** : Alias pour `pnpm`
- **`y`** : `yazi` (gestionnaire de fichiers ultra-rapide)

### 🔍 Modern CLI Utilities (À Préférer)

**Exploration & Recherche** : `fd` (find), `rg` (grep), `fzf` (fuzzy), `yazi` (file manager)
**Git & Dev** : `lazygit`, `gh`, `shellcheck`, `tldr`
**Monitoring** : `jq`, `httpie`, `btm` (bottom)
**Media** : `ffmpeg`, `imagemagick`, `tesseract` (OCR)

---

## 🏗️ Architecture

### The Three Layers

```
┌─────────────────────────────────────────────────────────┐
│  APPS (apps/)                                           │
│  stnd.gd, ade, stnd.build, ade-desktop, stnd-obsidian  │
│  dashboard, stnd-mac, webhook-worker                    │
│  Each Astro app: astro.config + modules/ + minimal src/ │
├─────────────────────────────────────────────────────────┤
│  STANDARD FRAMEWORK (packages/)                         │
│  @stnd/core — the orchestrator integration              │
│  @stnd/styles — the CSS framework                       │
│  @stnd/press — the content engine                       │
│  @stnd/server — server infrastructure                   │
│  + account, ui, launcher, fonts, themes, icon, etc.     │
├─────────────────────────────────────────────────────────┤
│  INFRASTRUCTURE                                         │
│  Cloudflare (Pages, D1, R2, KV, Vectorize, Workers)     │
│  Astro (SSR, View Transitions, Content Collections)     │
│  Svelte 5 (Runes mode for interactive islands)          │
│  Tauri 2.0 (Desktop shells)                             │
│  Swift (macOS native experiments)                       │
└─────────────────────────────────────────────────────────┘
```

---

## 📦 Package Map (`packages/`)

### The Pillars (⭐ = deserves its own documentation)

| Package           | What it does                                                                                                                                                             | Status   |
| :---------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------- |
| `@stnd/core` ⭐   | **THE ORCHESTRATOR.** Astro integration. Bootstraps the module system, registers Vite aliases, injects styles, orchestrates middleware, provides the Hook portal system. | **Core** |
| `@stnd/styles` ⭐ | **THE DESIGN SYSTEM.** Golden ratio, Swiss grid, OKLCH color system, typographic scale, baseline rhythm, prose layout, dark mode, print styles, e-ink support.           | **Core** |
| `@stnd/press` ⭐  | **THE CONTENT ENGINE.** Markdown → HTML with typography transforms. Smart quotes, proper dashes, fractions. Document conversion from DOCX, PDF, HTML, RTF.               | **Core** |
| `@stnd/server`    | Server infrastructure. `StandardRoot`, `StandardModel`, JWT auth, sessions, CORS, error handling, i18n.                                                                  | **Core** |

### Authentication & Identity

| Package         | What it does                                                                                                  | Status     |
| :-------------- | :------------------------------------------------------------------------------------------------------------ | :--------- |
| `@stnd/account` | Better Auth wrapper. Account management, passkeys, Kysely D1 adapter. Uses `@stnd/art` for avatar generation. | **Active** |

### UI & Presentation

| Package          | What it does                                                                                                                                          | Status                 |
| :--------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :--------------------- |
| `@stnd/ui`       | UI component library. Dropdown, combobox, dialog manager, shared Astro/Svelte components.                                                             | **Active**             |
| `@stnd/layout`   | Base boilerplate layouts with everything initialized. Meta tags, Open Graph, Schema.org, favicons — the invisible infrastructure of a well-made page. | **Active**             |
| `@stnd/launcher` | Universal command palette engine (Svelte 5 runes). A shared launcher used everywhere across apps.                                                     | **Active**             |
| `@stnd/views`    | Different views for the launcher. Might merge into `@stnd/launcher` as a subfolder eventually.                                                        | **Active** — May merge |
| `@stnd/icon`     | Icon system. Phosphor (`ph`) by default, MingCute for ADE. File-based SVGs with Iconify fallback.                                                     | **WIP**                |
| `@stnd/fonts`    | Self-hosted typefaces as module manifests. Inter, Instrument Sans, IBM Plex Mono, Kalice, Cargo Diatype, and many more. Our curated collection.       | **Active**             |
| `@stnd/themes`   | Temperaments: Humanist, Technical, Editorial, Academic, International, Gallery. Each a complete design system. A real playground.                     | **Active**             |

### Browser & Client

| Package        | What it does                                                                                           | Status     |
| :------------- | :----------------------------------------------------------------------------------------------------- | :--------- |
| `@stnd/client` | Browser utilities. Keyboard shortcuts, touch gestures, clipboard, deep links, stores, e-ink detection. | **Active** |
| `@stnd/store`  | Framework store helpers and utilities (nanostores).                                                    | **Active** |

### Content & Data

| Package         | What it does                                                                                                                                                                                                | Status                    |
| :-------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------ |
| `@stnd/modules` | All built-in modules the framework offers: confetti, toast, lab, launcher, themes, fonts, keyboard, gestures, math, mermaid, p5, image-zoom, sitemap, robots, RSS, scroll-wrappers, copy-buttons, and more. | **Active**                |
| `@stnd/loader`  | Custom content collection loader. Currently only supports Notion as a source.                                                                                                                               | **Active**                |
| `@stnd/ingest`  | Utilities to import anything and convert to Markdown. Feels more like an app need than a framework feature — might move into `stnd.gd`.                                                                     | **Active** — May relocate |

### Tooling & Dev

| Package       | What it does                                                                                              | Status     |
| :------------ | :-------------------------------------------------------------------------------------------------------- | :--------- |
| `@stnd/bin`   | CLI helper for creating new websites and modules from templates.                                          | **Active** |
| `@stnd/log`   | Framework's scoped structured logging (server + client).                                                  | **Active** |
| `@stnd/lab`   | The lab panel — a live CSS token inspector we love to play with.                                          | **Active** |
| `@stnd/utils` | Shared pure utility functions: slugify, deepMerge, formatDate, excerptWords, validateEmail, and 80+ more. | **Active** |

### Creative

| Package     | What it does                                                                                            | Status            |
| :---------- | :------------------------------------------------------------------------------------------------------ | :---------------- |
| `@stnd/art` | New kid in town. Modular generative art (p5.js). Used for avatar creation, but has much more potential. | **New** — Growing |

### Legacy / Under Review

| Package            | What it does                                          | Status                          |
| :----------------- | :---------------------------------------------------- | :------------------------------ |
| `@stnd/ai`         | OpenRouter AI integration module. Not currently used. | **Unused** — May remove         |
| `@stnd/cloudflare` | Old Cloudflare integration utilities.                 | **Legacy** — Remove after audit |

### Import Hierarchy (Strict)

```
SHARED  → imports nothing
          @stnd/utils, @stnd/log, @stnd/styles, @stnd/fonts,
          @stnd/themes, @stnd/icon, @stnd/store

CORE    → imports SHARED only
          @stnd/core, @stnd/server, @stnd/modules, @stnd/account

FEATURE → imports CORE + SHARED, NEVER imports other FEATURE packages
          @stnd/press, @stnd/client, @stnd/launcher, @stnd/ui,
          @stnd/layout, @stnd/art, @stnd/lab, @stnd/views
```

---

## 🗺️ Application Map (`apps/`)

### L'art d'enseigner — The Business

| App                 | Tech                  | What                                                                               | Status           |
| :------------------ | :-------------------- | :--------------------------------------------------------------------------------- | :--------------- |
| `apps/ade/`         | Astro + Svelte 5 + CF | The actual business website for the homeschooling enterprise.                      | **Production**   |
| `apps/ade-desktop/` | Svelte + Tauri 2.0    | Offline version for parents — traveling families, bad internet, parental controls. | **Experimental** |

### Standard::Garden — The Platform

| App                   | Tech                  | What                                                                                              | Status           |
| :-------------------- | :-------------------- | :------------------------------------------------------------------------------------------------ | :--------------- |
| `apps/stnd.gd/`       | Astro + Svelte 5 + CF | Digital garden platform. Paste text, get a beautiful URL. No dopamine traps.                      | **Production**   |
| `apps/stnd-obsidian/` | Obsidian Plugin       | The "official app" and first funnel. Removes friction to publish. Includes Chisel (CSS snippets). | **Active**       |
| `apps/stnd-mac/`      | Swift                 | macOS tray icon — drag-and-drop uploads to Standard::Garden.                                      | **Experimental** |

### Standard Framework

| App                | Tech                 | What                                                         | Status     |
| :----------------- | :------------------- | :----------------------------------------------------------- | :--------- |
| `apps/stnd.build/` | Astro + `@stnd/core` | Framework homepage + playground + error documentation pages. | **Active** |

### Personal & Utility

| App                    | Tech           | What                                                                                 | Status           |
| :--------------------- | :------------- | :----------------------------------------------------------------------------------- | :--------------- |
| `apps/dashboard/`      | Tauri + Svelte | Personal dashboard experiment — transparency, desktop UI beyond browser constraints. | **Experimental** |
| `apps/webhook-worker/` | CF Worker      | "Deploy" button for Notion — so Francis's wife can update the site without code.     | **Experimental** |

---

## 🌿 How Apps Work

The Astro-based apps (`stnd.gd`, `ade`, `stnd.build`) all follow the same module pattern. The Tauri, Swift, and Worker apps are standalone and do not use `@stnd/core`.

### File Structure (Astro Apps)

```
apps/my-app/
├── astro.config.mjs          # Imports @stnd/core with module config
├── wrangler.toml              # Cloudflare bindings (D1, R2, KV, etc.)
├── modules/                   # ALL application code lives here (@modules/ alias)
│   ├── core/                  # 🦴 The Core — foundation module
│   │   ├── index.module.js    # Module manifest (middleware, actions, aliases)
│   │   ├── models/            # Domain models (Root, User, Visitor, etc.)
│   │   ├── layouts/           # App layouts (Base.astro, Header, Footer)
│   │   ├── routes/            # Core routes (index, 404, catch-all)
│   │   ├── components/        # App-wide components
│   │   ├── styles/            # App styles
│   │   └── client/            # Client-side boot and utilities
│   ├── feature-a/             # Feature module (vertical slice)
│   └── feature-b/             # Another feature module
├── src/                       # MINIMAL — only Astro-mandated files
│   ├── content.config.ts      # Content collections (required by Astro)
│   └── env.d.ts               # TypeScript declarations (required by Astro)
├── content/                   # Static content files (markdown)
└── public/                    # Static assets
```

### The Module Manifest

```javascript
// modules/my-feature/index.module.js — every module has one
export default {
  id: "my-feature",
  name: "My Feature",
  description: "What this module does",

  routes: [
    { path: "/feature", entrypoint: "./routes/index.astro" },
    { path: "/feature/[slug]", entrypoint: "./routes/[slug].astro" },
  ],

  middleware: [{ entrypoint: "./middleware.ts", order: -100 }],
  styles: ["./styles/feature.scss"],
  actions: "./actions.ts",
  aliases: { "@my-feature": "." },
  dependencies: ["core"],
};
```

### The Litmus Test

**"If I delete this module folder, does the site crash?"**

- **YES** → It belongs in the **core module**. Be careful.
- **NO** → It's a **feature module**. It should be removable without breaking anything else.

### Import Rules Within `modules/`

```
core/          → imports @stnd/* packages only (never feature modules)
feature-a/     → imports core/ and @stnd/* packages
feature-b/     → imports core/ and @stnd/* packages
feature-a/ ✗   → NEVER imports feature-b/ (no cross-module imports)
```

All cross-module imports use the `@modules/` alias:

```javascript
import { Note } from "@modules/core/models/Note";
import { User } from "@modules/core/models/User";
import Base from "@modules/core/layouts/Base.astro";
```

---

## ⚙️ The Request Lifecycle (Astro Apps)

```
HTTP Request hits Cloudflare Edge
  │
  ├─ Module middleware runs (ordered by priority)
  │   ├─ Asset skip (static files bypass Root — performance)
  │   └─ Root.enter(context)
  │       ├─ Resolves env (cloudflare:workers or runtime fallback)
  │       ├─ Extracts DB, Bucket, KV bindings
  │       ├─ Hydrates User/Visitor from session
  │       ├─ Resolves domain context
  │       └─ Attaches to context.locals.root
  │
  ├─ Astro page / API endpoint renders
  │   └─ Accesses context.locals.root for everything
  │
  └─ Response returned
```

### StandardRoot → App Root

Each app extends `StandardRoot` from `@stnd/server`:

```typescript
class Root extends StandardRoot {
  declare public visitor: Visitor;
  public garden!: Garden;

  static async enter(context: APIContext): Promise<Root> {
    const root = (await super.enter(context)) as Root;
    if (!root.env || !root.db) {
      throw new Error("Runtime environment not available");
    }
    root.bucket = root.env.GARDEN_BUCKET;
    root.visitor = await Visitor.fromUrl(root, context);
    root.garden = await Garden.resolve(root);
    return root;
  }
}
```

### StandardModel (Caching)

```typescript
class Note extends StandardModel<NoteData, Root> {
  static async load(root: Root, slug: string) {
    return this.withCache(
      root,
      `note:${slug}`,
      async () => {
        return await root.db
          .prepare("SELECT * FROM notes WHERE slug = ?")
          .bind(slug)
          .first();
      },
      300,
    ); // 5 min TTL
  }
}
```

---

## 📂 Standard Garden (`apps/stnd.gd/`) — Detail

### What It Is

Pastebin for prose. The app that started everything — born from doing a personal digital garden in Obsidian and finding that no tool on the market respects the author. Every platform fills the brain with dopamine. Standard Garden just shows a note.

- Anonymous paste → `/a/nano_id` (7-day expiry)
- Free account → 10 permanent notes at `/@username/slug`
- Paid ($4/month) → Unlimited, private notes, custom domain

### Domain Models (`modules/core/models/`)

| Model           | Purpose                                                                         |
| :-------------- | :------------------------------------------------------------------------------ |
| `Root`          | Request context — extends StandardRoot, owns Visitor + Garden                   |
| `Visitor`       | The person making the request (authenticated or anonymous)                      |
| `Garden`        | Content space — commons (standard.garden) or personal (subdomain/custom domain) |
| `Author`        | Content owner — identity, settings, custom CSS, custom domain                   |
| `Note`          | A piece of content — extends StandardModel for KV caching                       |
| `ThemeResolver` | Resolves which Temperament to apply (frontmatter + author defaults)             |
| `Mycelium`      | Discovery network — backlinks, semantic search, related notes                   |

### Modules

| Module             | What it does                                                                                                                                       |
| :----------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core` 🦴          | Foundation — models, layouts (Base, Header, Footer), client boot, routes (home, /@user, /pricing, /daily, /random, /mycelium, 404, catch-all slug) |
| `api`              | REST API endpoints                                                                                                                                 |
| `writer`           | Note editor (CodeMirror-based)                                                                                                                     |
| `writer-toolbar`   | Writer toolbar extensions                                                                                                                          |
| `launcher`         | Command palette actions and views                                                                                                                  |
| `cdn`              | Image and asset delivery                                                                                                                           |
| `upload-system`    | File upload handling                                                                                                                               |
| `user-feed`        | RSS and feed generation                                                                                                                            |
| `raw`              | Minimal "raw" note rendering                                                                                                                       |
| `static`           | Static page routes                                                                                                                                 |
| `continuity`       | Session and user continuity                                                                                                                        |
| `export`           | Note export formats                                                                                                                                |
| `_domain-extended` | Extended domain features (prefixed `_` = disabled/WIP)                                                                                             |
| `_graft`           | Obsidian sync/import (WIP)                                                                                                                         |
| `_graft-cite`      | Citation grafting (WIP)                                                                                                                            |
| `_manual`          | Manual/documentation (WIP)                                                                                                                         |
| `_moderator`       | Moderation tools (WIP)                                                                                                                             |

> **Convention**: Modules prefixed with `_` are disabled or work-in-progress. They exist in the codebase but are not loaded by the module system.

---

## 📂 L'art d'enseigner (`apps/ade/`) — Detail

### What It Is

The actual business website. Orthopédagogie + parent empowerment + homeschooling resources.

Features:

- Chroniques (blog articles about learning and parenting)
- Services pages (consulting offerings)
- Formations (e-learning courses)
- Boutique (purchasable resources and exercises)
- Video hosting (Vidstack-based)
- Testimonials
- Better Auth authentication

### Domain Models (`modules/core/models/`)

| Model  | Purpose                                                        |
| :----- | :------------------------------------------------------------- |
| `Root` | Request context (env, db, user)                                |
| `User` | Authenticated user with access_rights for formations and admin |

### Modules

| Module           | What it does                                                                                                                                 |
| :--------------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| `core` 🦴        | Foundation — Root, User, layouts (Base), middleware, styles, home route, contact, search index, 404, admin views (launcher hook)             |
| `chronique`      | Blog articles and archive                                                                                                                    |
| `services`       | Service/consulting pages                                                                                                                     |
| `formation`      | E-learning courses                                                                                                                           |
| `boutique`       | Course and resource shop                                                                                                                     |
| `faqs`           | FAQ sections                                                                                                                                 |
| `testimonials`   | Client testimonials                                                                                                                          |
| `video_player`   | Video streaming (Vidstack)                                                                                                                   |
| `marauder`       | SEO and indexing tools                                                                                                                       |
| `marketing`      | Marketing pages and funnels                                                                                                                  |
| `apps`           | Mini-apps / interactive resources that will become products parents can buy (exercises for kids). Experimental but the concept is validated. |
| `ambiant`        | Ambient/mood features                                                                                                                        |
| `style-original` | Original style overrides                                                                                                                     |
| `_conte`         | Story/tale feature (WIP)                                                                                                                     |
| `_langagier`     | Language-specific formation (WIP)                                                                                                            |
| `_ressources`    | Resource library (WIP)                                                                                                                       |

### Auth Flow

ADE uses `@stnd/account` (Better Auth wrapper):

1. User initiates login → Better Auth session created
2. Session stored in auth cookie
3. `User.fromRequest()` resolves user from session on every request
4. Roles and permissions control access to formations and admin tools

### Icon System

ADE uses **MingCute** as its icon library (3,324 icons, all `-line` variants). Every icon token is mapped in `modules/core/index.module.js`:

```javascript
config: {
  icon: {
    library: "mingcute",
    tokens: {
      search: "mingcute:search-line",
      close: "mingcute:close-medium-line",
      menu: "mingcute:menu-line",
      // ~77 tokens mapped
    }
  }
}
```

---

## 📂 stnd.build (`apps/stnd.build/`) — Detail

### What It Is

The homepage for the Standard Framework. Three purposes:

1. **Landing page** — Presenting the framework for eventual open-source release
2. **Playground** — Testing components and features of the framework
3. **Error documentation** — When the framework throws a fatal error, the log includes a link to a page here explaining the What, Why, and How

### Modules

| Module    | What it does                                       |
| :-------- | :------------------------------------------------- |
| `core`    | Foundation — framework showcase routes and layouts |
| `content` | Documentation content and error explanation pages  |

---

## 🎨 Design Philosophy

### The Three Pillars

1. **Respect for the Author** — Professional typography applied automatically. Swiss Grid. Golden Ratio. Your mom's recipe looks like a cookbook.
2. **Respect for the User** — Don't waste their time. Speed is respect. 10 seconds from thought to URL.
3. **Respect for the World** — Efficient code on the edge is ecological stewardship. 10,000 users for <$200/month.

### The Vocabulary

We use physical metaphors, not abstract programmer terms:

| Programmer Term  | Standard Term                    | Why                             |
| :--------------- | :------------------------------- | :------------------------------ |
| Background color | **Paper** (`--color-background`) | The surface where thoughts rest |
| Text color       | **Ink** (`--color-foreground`)   | The permanent mark of content   |
| Accent color     | **Signal** (`--color-accent`)    | Where attention flows           |
| Border           | **Rule** (`--color-border`)      | Structural division             |
| Theme            | **Temperament**                  | The DNA of content              |
| `/temp/` URLs    | **`/a/`**                        | Annual / Anonymous / Aisle      |
| User profile     | **`/@username`**                 | Identity first                  |

### The Six Temperaments

1. **International** — Swiss minimalism (Inter)
2. **Technical** — Graph paper, monospace, safety orange (IBM Plex Mono)
3. **Humanist** — Warm serifs, cream paper (Garamond/Jenson)
4. **Editorial** — Newspaper authority, drop caps (Source Serif)
5. **Academic** — Scholarly, sidenotes, journal-style
6. **Gallery** — Invisible UI, museum-style

Users don't choose themes. We apply the right typography automatically. They can override via frontmatter (`theme: technical`), but the default is always beautiful.

### OKLCH Color System

One seed color generates the entire harmonious palette:

```css
--color-accent: #d65d0e; /* User picks Safety Orange */

/* We extract the DNA and rotate hues */
--pigment-red: oklch(var(--safe-l) var(--safe-c) 25);
--pigment-yellow: oklch(var(--safe-l) var(--safe-c) 85);
--pigment-green: oklch(var(--safe-l) var(--safe-c) 145);
--pigment-blue: oklch(var(--safe-l) var(--safe-c) 240);
--pigment-purple: oklch(var(--safe-l) var(--safe-c) 300);
```

Pastel stays pastel. Neon stays neon. Military stays military.

### Icon System

Two curated icon libraries, unified API:

| Library           | Icons | Default for       | Notes                                                                                |
| :---------------- | :---- | :---------------- | :----------------------------------------------------------------------------------- |
| **ph** (Phosphor) | 1,512 | Standard Garden   | Local files + `@iconify-json` fallback + API fallback                                |
| **mingcute**      | 3,324 | L'art d'enseigner | Local files only (no npm package). All `-line` variants, kebab-case, `currentColor`. |

**Resolution order**: Local SVG → Iconify JSON package → Iconify API

Each app declares its library + token map in `modules/core/index.module.js`.

---

## 🔧 Common Patterns

### API Response Format

```javascript
{ success: true, data: {...}, message: "Optional" }    // Success
{ success: false, error: "User-friendly message" }     // Error
```

### Database Queries (Always Prepared)

```javascript
const note = await db
  .prepare("SELECT * FROM notes WHERE slug = ? AND owner_id = ?")
  .bind(slug, userId)
  .first();
```

### Logging

```javascript
import Log from "@stnd/log";
const log = Log({ scope: "FeatureName" });

log.info("Operation started", { userId, noteId });
log.error("Failed", { error, stack: error.stack });
```

### Error Handling in API Endpoints

```javascript
import { withErrorHandling, Errors } from "@stnd/server/errors";

export const POST = withErrorHandling(async ({ request, locals }) => {
  const root = locals.root;
  if (!root.visitor?.raw?.isAuthenticated) {
    throw Errors.authRequired();
  }
  return new Response(JSON.stringify({ success: true, data }));
});
```

### Svelte 5 (Runes Only)

```svelte
<script>
  let count = $state(0);
  let doubled = $derived(count * 2);

  $effect(() => {
    console.log(`Count is now ${count}`);
  });
</script>
```

No old Svelte 3/4 patterns. No `$:` reactive statements. Runes only.

---

## 🛠️ Development

### Key Commands

```bash
# Standard Garden
cd apps/stnd.gd
pnpm dev              # Dev server on port 8089
pnpm build            # Production build
pnpm db:reset:local   # Reset local D1 database

# L'art d'enseigner
cd apps/ade
pnpm dev              # Dev server on port 8083
pnpm build            # Production build

# stnd.build
cd apps/stnd.build
pnpm dev              # Framework homepage dev

# Tests (stnd.gd)
pnpm test:unit        # Vitest
pnpm test:e2e         # Playwright
```

### Environment Variables

Each app has its own `.env`:

```bash
JWT_SECRET=dev-secret-key-change-me
PUBLIC_API_URL=/api
# Cloudflare bindings are auto-configured by Wrangler
```

### Wrangler Bindings

Access via `locals.runtime.env` or `import("cloudflare:workers")`:

```javascript
const db = env.DB; // D1 database
const bucket = env.GARDEN_BUCKET; // R2 storage
const kv = env.GARDEN_KV; // KV store
const ai = env.AI; // Cloudflare AI
const vectorize = env.VECTORIZE; // Vectorize index
```

---

## 📝 Documentation Habits

### Comment the "Why", Not the "What"

```javascript
// ❌ Bad
// Set the user ID
userId = 123;

// ✅ Good
// Anonymous notes expire after 7 days to encourage account creation
// while keeping storage costs sustainable (~$200/month for 10K users)
if (!user) {
  expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
}
```

### Use "We", Not "I"

This is collaborative. "We implemented..." not "I implemented..."

### Commit Messages (Conventional)

```
feat: add drag-and-drop image upload
fix: resolve auth token expiration bug
refactor: move middleware from src/ to module system
docs: update AGENTS.md with current architecture
```

---

## 🧭 Decision Framework

When facing a choice, ask:

1. **Does it add friction?** → Reject it
2. **Does it waste time?** → Reject it
3. **Does it waste resources?** → Reject it
4. **Is it a tool or a trap?** → Tools let users leave. Traps keep them.
5. **Does it belong in the framework or the app?** → If two apps need it, it's framework. If one app needs it, it's a module.

When in doubt, choose simplicity. A well-made tool doesn't need to justify itself.

---

## 🛠️ Skills

Reusable scripts any agent can run, with a one-line trigger for *when* to use them.
The source of truth is the top-level **`skills/`** folder (see `skills/README.md`).
Claude auto-discovers them via `.claude/skills/` symlinks; **every other agent
(Gemini, Cursor, Copilot, Codex) should read this section** and run the command
when the trigger matches.

| Skill | Use it when the user… | Run |
| :---- | :-------------------- | :-- |
| `vault-append-daily` | wants to log something / write to their journal / add to today's Obsidian daily note | `node skills/vault-append-daily/scripts/append.js "message"` |
| `vault-cleanup` | wants to clean up notes / strip emojis from headers / standardize markdown formatting | `node skills/vault-cleanup/scripts/cleanup.js <file-or-dir>` |

To add a skill: drop it in `skills/<name>/` (a `SKILL.md` + `scripts/`), symlink it
into `.claude/skills/`, and add a row here. Full conventions in `skills/README.md`.

---

## 🔗 Essential Files

### Utopie Monorepo Root

- `AGENTS.md` — **You are here.**
- `ATLAS.md` — The poetic framework (how the system _feels_)
- `README.md` — Public-facing project overview
- `packages/README.md` — Full Standard Framework documentation
- `.dependency-cruiser.cjs` — Module boundary enforcement
- `pnpm-workspace.yaml` — Workspace configuration

### Standard Garden (`apps/stnd.gd/`)

- `astro.config.mjs` — Framework + module configuration
- `wrangler.toml` — Cloudflare bindings
- `modules/core/index.module.js` — Core manifest
- `modules/core/models/Root.ts` — Domain root (extends StandardRoot)
- `modules/core/models/Visitor.ts` — User/session model
- `modules/core/models/middleware.ts` — Request lifecycle
- `modules/core/models/Note.ts` — Content model
- `modules/core/models/Garden.ts` — Content space
- `modules/core/models/Author.ts` — Content owner

### L'art d'enseigner (`apps/ade/`)

- `astro.config.js` — Framework + module configuration
- `wrangler.toml` — Cloudflare bindings
- `modules/core/index.module.js` — Core manifest (includes icon token map)
- `modules/core/models/Root.ts` — Domain root
- `modules/core/models/User.ts` — User model (Better Auth)

### Standard Framework (`packages/`)

- `packages/core/` — The orchestrator integration
- `packages/server/src/StandardRoot.ts` — Base request context
- `packages/server/src/StandardModel.ts` — Abstract model with caching
- `packages/account/` — Better Auth wrapper
- `packages/styles/` — CSS framework source
- `packages/press/` — Content engine
- `packages/icon/` — Icon system

---

## 🧭 Quick Reference: Where Things Live

```
Want to...                          → Look in...
──────────────────────────────────────────────────────────────
Change how a request is bootstrapped → modules/core/models/Root.ts
Change auth / session logic         → modules/core/models/User.ts (ADE)
                                    → modules/core/models/Visitor.ts (Garden)
Add a new domain model              → modules/core/models/
Change the base HTML layout         → modules/core/layouts/Base.astro
Add a new page route                → modules/<feature>/routes/
Add a launcher command              → modules/launcher/
Change CSS framework tokens         → packages/styles/
Change markdown rendering           → packages/press/
Change how modules are discovered   → packages/core/
Change icon library mapping         → modules/core/index.module.js (config.icon.tokens)
Add a new built-in module           → packages/modules/
Add a new font                      → packages/fonts/
Test a framework component          → apps/stnd.build/ (playground pages)
Document a framework error          → apps/stnd.build/ (error pages)
Run boundary checks                 → npx depcruise --config ../../.dependency-cruiser.cjs modules/
```

---

**Last Updated**: 2026-03-02
**Maintained With**: Care, craft, and a healthy respect for typography

_"A well-made tool doesn't apologize for its purpose. It simply serves it with quiet dignity."_
