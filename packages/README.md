---
aliases: []
created: 2026-06-14 17:15
modified: 2026-07-05 19:47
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

Standard is not merely a set of tools: it is the rules — file structure,
typographic design, photo archiving, code lifecycle — and **@stnd** is their
implementation: a modular Astro framework with classical typography, a module
system, and edge-first architecture. The founding principle is **tool
independence**: applications pass, files and their norms remain.

**The norms are published as books** — Markdown, Vault, Design, Syntax, Photo,
Code, plus this framework's own reference — on the bookshelf at
[stnd.build/manual](https://stnd.build/manual). The framework conforms to the
books, never the other way around.

**The three respects.** 1. *The author* — professional typography,
automatically. 2. *The reader* — speed is respect; instant on the edge.
3. *The world* — efficiency by architecture is an ecological position.

## 📦 Package Architecture

### SHARED Layer (Pure utilities — imports nothing with opinions)

| Package            | Description                                                                         |
| :----------------- | :---------------------------------------------------------------------------------- |
| **`@stnd/log`**    | Scoped, colorful logging utility for server and client side.                        |
| **`@stnd/utils`**  | Pure utility functions: strings, dates, slugs, CSS sanitization. No business logic. |
| **`@stnd/styles`** | CSS fine-art typography framework, tokens, and golden-ratio-based design system.    |
| **`@stnd/fonts`**  | Curated collection of high-quality open-source typefaces.                           |
| **`@stnd/themes`** | Theme variations (academic, editorial, humanist, technical, etc.).                  |

### CORE Layer (Infrastructure — imports SHARED only)

| **`@stnd/server`** | Server infrastructure: StandardRoot, StandardModel, auth (JWT/sessions), CORS, errors, i18n. |
| **`@stnd/core`** | The Astro integration orchestrator. Bootstraps modules, virtual modules, and configuration injection. |
| **`@stnd/modules`** | Module system: loader, virtual module generators, Hook component, content collections helper. |

### FEATURE Layer (Capabilities — imports CORE + SHARED)

| Package                | Description                                                                                                    |
| :--------------------- | :------------------------------------------------------------------------------------------------------------- |
| **`@stnd/press`**      | Content processing: Markdown rendering, typography transforms, document conversion (DOCX/PDF/HTML → Markdown). |
| **`@stnd/client`**     | Client-side utilities: keyboard shortcuts, gestures, clipboard, stores (nanostores), e-ink detection.          |
| **`@stnd/ui`**         | Reusable UI components (Astro + Svelte).                                                                       |
| **`@stnd/layout`**     | Base layouts: Meta, Base, Encrypted.                                                                           |
| **`@stnd/launcher`**   | Universal command palette engine (Svelte).                                                                     |
| **`@stnd/cloudflare`** | Cloudflare integration: image optimization, Pages Functions deployment.                                        |
| **`@stnd/ai`**         | OpenRouter AI integration for Astro.                                                                           |

### DEV Layer

| Package         | Description                                            |
| :-------------- | :----------------------------------------------------- |
| **`@stnd/lab`** | Development tool: live CSS token inspector and editor. |

### APP Layer

| Package         | Description                                 |
| :-------------- | :------------------------------------------ |
| **`@stnd/cli`** | `stnd` CLI command for terminal publishing. |

---

## 🔀 Import Hierarchy (Strict)

```yml
SHARED (bottom layer — the foundation)
  ↓ can import: nothing

CORE (middle layer — the frame)
  ↓ can import: SHARED

UI-PRIMITIVES (icon, ui) — a sub-tier within FEATURES
  ↓ can import: CORE, SHARED
  Visual building blocks (Icon, Avatar, Dropdown) meant to be composed.

FEATURES (top layer — the details)
  ↓ can import: CORE, SHARED, UI-PRIMITIVES
  ✗ NEVER import: another feature's LOGIC
```

> **On UI primitives.** `icon` and `ui` are the one sanctioned exception to
> *“features never import features”*: they’re composable visual primitives, so a
> feature UI importing `@stnd/icon`‘s `Icon` or `@stnd/ui`’s `Avatar` is reuse,
> not coupling. The rule that still holds absolutely: never reach into another
> feature’s *logic*. Composing a component ≠ depending on a feature.

---

## 🚧 No Assumption Bleed (behavioral isolation)

The import hierarchy above prevents **static** coupling. This rule prevents the
**behavioral** kind — the leak that import rules don’t catch.

> **A shared code path must not bake an assumption that is true for only one app
> or one content source.** Per-app intent is declared in that app’s config;
> shared code stays source-agnostic.

The smell: a global plugin, a default, or a registry entry that *“knows”* where
files live, what a URL looks like, or how one app is wired — and then runs for
everyone. It works for the app it was written against and silently corrupts the
others. (See [ADR-0001](https://stnd.build/manual/adr/0001-image-pipeline): a
global image plugin assumed every image was a loose vault file and rewrote
Standard Garden’s `/cdn/…` URLs into dead `/assets/vault/…` paths.)

How to stay clean:

- **Declare, don’t assume.** If behavior differs per app, it’s config the app
  sets — not a branch a shared module guesses. Prefer *presence of data = mode*
  over a module silently activating.
- **Source-agnostic shared code.** A package processes what it’s given; it does
  not encode where one app’s bytes live or how one app serves them.
- **One owner per concern.** Two passes doing the same job in different places is
  a bleed waiting to happen — collapse them.
- **Fail loud on ambiguity.** A half-declared intent throws with a
  `stnd.build/manual/<slug>` link, never degrades to a silent wrong default.

Litmus test: *would this code do the wrong thing if a different app — with a
different content source — imported it unchanged?* If yes, the per-source part
belongs in config, not in the shared path.

---

## 📋 Migration Map (v0.5.0)

The following files were relocated to their proper architectural homes:

| Old Location                        | New Location                         | Reason                                                       |
| :---------------------------------- | :----------------------------------- | :----------------------------------------------------------- |
| `@stnd/utils/auth.js`               | **`@stnd/server/auth`**              | Server infrastructure, not a pure utility                    |
| `@stnd/utils/cors.js`               | **`@stnd/server/cors`**              | Server middleware concern                                    |
| `@stnd/utils/errors.js`             | **`@stnd/server/errors`**            | Full error framework with HTTP semantics                     |
| `@stnd/utils/i18n.js`               | **`@stnd/server/i18n`**              | Server-side language detection from requests                 |
| `@stnd/utils/stores.js`             | **`@stnd/client/stores`**            | Client-side state management (nanostores)                    |
| `@stnd/utils/eink.js`               | **`@stnd/client/eink`**              | 100% client-side (window, document, navigator)               |
| `@stnd/utils/document-converter.js` | **`@stnd/ingest`** | Content transformation with heavy deps (mammoth, pdfjs-dist) |
| `@stnd/utils/collections.js`        | **`@stnd/modules/collections`**      | Astro-specific content collection helper                     |

### Deleted (stale code)

| File                                | Reason                                                                 |
| :---------------------------------- | :--------------------------------------------------------------------- |
| `@stnd/utils/permalink.js`          | Duplicated `slugify()` and `generatePermalink()` already in `utils.js` |
| `@stnd/cloudflare/api/comments.js`  | 11ty-era GitHub-backed comments — not the D1 architecture              |
| `@stnd/cloudflare/api/contact.js`   | Stub endpoint returning plain text — dead code                         |
| `@stnd/cloudflare/api/ai-search.js` | App-specific endpoint with old domain references                       |

### Import Path Updates for Consumers

```javascript
// Auth (JWT, sessions)
// OLD: import { signJWT, getSession } from "@stnd/utils/auth"
// NEW:
import { signJWT, getSession } from "@stnd/server/auth";

// CORS
// OLD: import { getCorsHeaders } from "@stnd/utils/cors"
// NEW:
import { getCorsHeaders } from "@stnd/server/cors";

// Errors
// OLD: import { AppError, handleError } from "@stnd/utils/errors"
// NEW:
import { AppError, handleError } from "@stnd/server/errors";

// i18n
// OLD: import { detectLanguage } from "@stnd/utils/i18n"
// NEW:
import { detectLanguage } from "@stnd/server/i18n";

// E-ink
// OLD: import { initEInk } from "@stnd/utils/eink"
// NEW:
import { initEInk } from "@stnd/client/eink";

// Stores
// OLD: import { toastStore, themeStore } from "@stnd/utils/stores"
// NEW:
import { toastStore, themeStore } from "@stnd/client/stores";

// Document conversion
// OLD: import { convertDocumentToMarkdown } from "@stnd/utils/document-converter"
// NEW:
import { convertDocumentToMarkdown } from "@stnd/ingest";

// Collections
// OLD: import { defineStandardCollection } from "@stnd/utils/collections"
// NEW:
import { defineStandardCollection } from "@stnd/modules/collections";
```

---

## 🚀 @stnd/core

The core integration that brings everything together.

### Usage in `astro.config.mjs`

```javascript
import { defineConfig } from "astro/config";
import standard from "@stnd/core";

export default defineConfig({
  integrations: [
    standard({
      // 1. Log Level
      logLevel: "DEBUG", // 'INFO', 'WARN', 'ERROR', 'SILENT'

      // Gold standard modules load automatically:
      //   styles, robots, headers, manifest, sitemap, @stnd/fonts/inter
      // Just add your own on top:
      moduleLoad: [
        "@stnd/modules/rss",
        "@stnd/modules/humans",
        "@stnd/fonts/kalice",
        "@stnd/themes/editorial",
      ],
      // Opt out of specific defaults:
      // moduleExclude: ["@stnd/modules/sitemap"],
    }),
  ],
});
```

This single integration:

1. **Bootstraps the Module System**: Scans `modules/` and loads definitions.
2. **Configures Vite**: Sets up aliases (`@stnd/*`, `@modules`), virtual modules, and styling.
3. **Injects the Gold Standard**: Security headers, robots.txt, sitemap, manifest — all automatic.
4. **Orchestrates Middleware**: Chains middleware from all loaded modules.

---

## 🧱 @stnd/server

Server-side foundation shared across all Standard projects.

### StandardRoot & StandardModel

```typescript
import { StandardRoot, StandardModel } from "@stnd/server";

// Extend in your app:
class Root extends StandardRoot {
  static async enter(context) {
    const root = await super.enter(context);
    // Wire app-specific KV binding:
    root.kv = root.env?.MY_APP_KV;
    // Create app-specific Visitor:
    root.visitor = await Visitor.fromUrl(root, context);
    return root;
  }
}
```

### Auth (JWT + Sessions)

```javascript
import {
  signJWT,
  verifyJWT,
  getSession,
  createSession,
} from "@stnd/server/auth";

const token = await signJWT({ id: 1, email: "user@example.com" }, secret);
const payload = await verifyJWT(token, secret);
const session = await getSession(request, secret, "my-session");
```

### Error Handling

```javascript
import { Errors, handleError, withErrorHandling } from "@stnd/server/errors";

// Wrap API handlers automatically
export const POST = withErrorHandling(async ({ request, locals }) => {
  const user = locals.user;
  if (!user) throw Errors.authRequired();
  // ...
});
```

### CORS

```javascript
import { getCorsHeaders, handleCorsPreflight } from "@stnd/server/cors";
```

### i18n

```javascript
import { detectLanguage, getSupportedLanguages } from "@stnd/server/i18n";
```

---

## 🎨 @stnd/styles

The design system is based on **classical typography** and the **golden ratio**.

### Ratios

- **Golden Ratio** (`1.618`): Used for major layout blocks.
- **Silver Ratio** (`1.414`): Used for font scaling and line heights.
- **Halfstep** (`1.272`): Square root of Golden Ratio.

### Typographic Scale

| Token         | Class      | Description     |
| :------------ | :--------- | :-------------- |
| `--scale-8`   | `.scale-8` | Massive Display |
| `--scale-2`   | `.large`   | Subheading      |
| **`--scale`** | `body`     | **Base Size**   |
| `--scale-d2`  | `.small`   | Small Text      |
| `--scale-d3`  | `.smaller` | Footnotes       |
| `--scale-d4`  | `.micro`   | Metadata        |
| `--scale-d5`  | `.nano`    | Tiny labels     |

### Color System (OKLCH)

One seed color generates the entire palette:

- `--color-background` / `--color-foreground`
- `--color-accent`: Primary brand color.
- `--color-muted` / `--color-subtle`: Lower contrast text.
- `--color-border`: Automatically calculated.
- `--color-surface`: Card/panel backgrounds.
- `--color-success` / `warning` / `error` / `info`.

---

## 🧩 @stnd/modules

The Standard Module System enables vertical-slice architecture.

### Anatomy of a Module

```javascript
export default {
  id: "my-module",
  name: "Module Name",

  hooks: {
    "astro:config:setup": "./hooks/setup.js",
    "header:top": "./components/Banner.astro",
  },

  routes: [{ path: "/feature", entrypoint: "./routes/index.astro" }],

  styles: ["./styles/main.scss"],
  scripts: ["./scripts/client.js"],

  middleware: [{ entrypoint: "./middleware.js", order: 0 }],
};
```

### Hook Consumption

```astro
---
import Hook from "@stnd/modules/Hook.astro";
---
<header>
  <Hook id="header:top" props={{ user: data }} />
</header>
```

---

## 📰 @stnd/press

Content processing engine.

- **Markdown → HTML** rendering with typography
- **Typography transforms**: Smart quotes, hanging punctuation, etc.

> Document conversion (DOCX, PDF, HTML, RTF → Markdown) lives in **`@stnd/ingest`**:
>
> ```javascript
> import { convertDocumentToMarkdown } from "@stnd/ingest";
> const markdown = await convertDocumentToMarkdown(file);
> ```

---

## 🖥️ @stnd/client

Client-side utilities and enhancements.

- `keyboard.js` — Keyboard shortcut management
- `gestures.js` — Touch gesture detection
- `copy-to-clipboard.js` — Clipboard operations
- `deep-link.js` — Text fragment URL generation
- `eink.js` — E-ink display detection and mode switching
- `stores.js` — Nanostores (toast, theme) for UI state
- `iconify.js` — Icon management

---

## 🔠 @stnd/fonts

Self-hosting font modules. Each font is an `index.module.js`.

```javascript
// In astro.config.mjs moduleLoad:
moduleLoad: ["@stnd/fonts/instrument-serif", "@stnd/fonts/ibm-plex"];
// Note: @stnd/fonts/inter is included in the gold standard defaults
```

---

## 🛠 @stnd/utils

Pure utility functions. **No business logic, no opinions, no side effects.**

### String & Content

- `slugify(text)` — Robust slug generation
- `excerptWords(content, maxWords)` — Markdown-aware excerpts
- `firstParagraph(content)` — Extract first paragraph
- `getReadingTime(text)` — Reading time estimation
- `numberOfWords(text)` — Word count

### Filenames & IDs

- `isNanoId(str)` — Validate Nano ID format
- `generateShortId(length)` — Random short ID
- `sanitizeFilename(name, fallback)` — Safe filename string
- `makeUniqueFilename(base, usedSet)` — Ensure unique filename

### CSS Sanitization

- `sanitizeCssColor(value)` — Validates CSS color strings
- `sanitizeCssFontFamily(value)` — Validates font family strings
- `sanitizeCssNumber(value)` — Validates numeric values with units

### Date & Time

- `formatDate(date, format)` — ISO, HTML, dot, or locale
- `getYear(date)` — Extract year
- `timeAgo(timestamp)` — Relative time (*“5m ago”*)

### Data & Logic

- `deepMerge(target, …sources)` — Deep object merging
- `validateEmail(email)` — Basic email validation
- `generateApiKey()` — Secure random API key
- `filterData(arr, path, value)` — Filter by nested property

---

## 📡 @stnd/log

```javascript
import Log from "@stnd/log";
const log = Log({ scope: "MyScope" });

log.info("Hello world");
log.warn("Something happened");
log.error("Critical failure", error);
log.success("Operation complete");
log.debug("Debug info");
```
