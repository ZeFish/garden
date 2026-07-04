---
title: "@stnd/core"
aliases: []
created: 2026-06-20 13:56
modified: 2026-07-02 00:21
maturity: tree
mode: read
publish: false
status: active
tags:
  - package
  - stnd
theme: 
type: package
visibility: private
---

# @stnd/core

The **Standard** core integration is the technological foundation of the **Utopie** ecosystem. It provides a coherent framework for design, content rendering, module management, and server utilities.

This document serves as a technical reference for developers and AI agents working on the project.

---

## Architecture

The concept relies on a strict separation between the **Core** (static, tested) and **Modules/Spores** (dynamic, project-specific).

- **Standard Integration (`standard.js`)**: The orchestrator. It manages the auto-discovery of modules, injects routes and styles, and configures virtual modules.
- **Core Helpers (`core/`)**: Libraries of pure functions for authentication, formatting, logging, and data manipulation.
- **Press Engine (`@stnd/press`)**: High-end Markdown rendering engine (based on `markdown-it`) with support for runes, Obsidian callouts, and fine typography.
- **Design System (`@stnd/styles`)**: Mathematical design tokens, typographic scales, and the OKLCH color system.

---

## 🔌 Module System (Spores)

Modules are auto-discovered and orchestrate both logic and interface via a **Unified Hooks** system.

### Anatomy of a module (`index.module.js`):

```javascript
export default {
  id: "module-name",

  // Hooks: The brain of the module
  // - .js, .ts -> LOGIC (e.g., astro hooks, app events)
  // - .astro, .svelte, .md -> INTERFACE (e.g., header, footer)
  hooks: {
    "astro:config:setup": "./hooks/setup.js", // Astro logic
    "header:top": "./components/Banner.astro", // UI injection point
    "app:init": ["./init.ts", "./Widget.astro"], // Mixed is possible
  },

  routes: [{ path: "/my-route", entrypoint: "./routes/index.astro" }],
  styles: ["./styles.scss"],
  scripts: ["./client-side.js"],
  middleware: "./middleware.js",
};
```

### Virtual Modules & Rendering:

- `virtual:standard/hooks`: To execute logic (`runHook`).
- `virtual:standard/components`: Used by the `<Hook />` component for UI rendering.

**UI Consumption:**

```astro
import Hook from "@stnd/core/Hook.astro";
<Hook id="header:top" />
```

---

## 🛠 Helpers Reference (Core & Server)

Importable via `@stnd/server/[filename]` or `@stnd/utils/[filename]`.

### Authentication (`@stnd/server/auth.js`)

| Function | Signature | Description |
| :--- | :--- | :--- |
| `signJWT` | `signJWT(payload, secret)` | Signs a JWT token via the Web Crypto API. |
| `verifyJWT` | `verifyJWT(token, secret)` | Verifies and decodes a JWT. |
| `getSession` | `getSession(request, secret)` | Extracts the session from cookies. |
| `createSession` | `createSession(payload, secret)` | Generates the `Set-Cookie` header. |

### Browser & Client (`@stnd/client`)

| Function | Signature | Description |
| :--- | :--- | :--- |
| `copyToClipboard` | `copyToClipboard(text)` | Copies to clipboard (with fallback). |
| `emit` | `emit(name, detail)` | Global event bus (`window.dispatchEvent`). |
| `on` | `on(name, callback)` | Global event listener. |
| `standardGateView` | `standardGateView(view)` | Opens a specific view in the Gate. |
| `standardGatePrompt` | `standardGatePrompt(text)` | Opens the Gate with pre-filled text. |

### Document Converter (`@stnd/ingest`)

| Function | Signature | Description |
| :--- | :--- | :--- |
| `convertDocumentToMarkdown` | `convertDocumentToMarkdown(file)` | Converts DOCX, PDF, HTML, or RTF into Markdown. |
| `isSupportedDocument` | `isSupportedDocument(file)` | Checks if the file is convertible. |

### E-Ink Optimization (`@stnd/client/eink.js`)

| Function | Signature | Description |
| :--- | :--- | :--- |
| `initEInk` | `initEInk(options)` | Initializes E-Ink detection and styles. |
| `toggleEInkMode` | `toggleEInkMode()` | Manually toggles E-Ink mode. |

### Utils & Data (`@stnd/utils/index.js` & `@stnd/utils/slugify.js`)

| Function | Signature | Description |
| :--- | :--- | :--- |
| `slugify` | `slugify(text)` | Robust and universal slugifier. |
| `deepMerge` | `deepMerge(target, source)` | Deeply merges objects. |
| `getExcerpt` | `getExcerpt(content, opts)` | Extracts a summary (HTML/MD). |
| `formatDate` | `formatDate(date, format)` | Multilingual date formatting. |
| `getReadingTime` | `getReadingTime(text)` | Estimated reading time. |
| `validateEmail` | `validateEmail(email)` | Simplified email validation. |

### Other Helpers:

- `@stnd/server/cors.js`: `getCorsHeaders`, `handleCorsPreflight`.
- `@stnd/server/errors.js`: Standardized error classes (`StandardError`, `AuthError`, etc.).
- `@stnd/server/filename.js`: `sanitizeFilename`, `makeUniqueFilename`.
- `@stnd/log`: Scoped color logging system (`log.info`, `log.success`, `log.banner`).
- `@stnd/core/src/collections.js`: `defineStandardCollection` (Astro Content Layer helper).

---

## 🎨 Design Tokens (CSS Variables)

The system uses CSS variables (`--stnd-*` or root variables `:root`) for consistency.

### 📐 Geometry & Rhythm (`packages/styles/_standard-01-token.scss`)

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `--ratio-golden` | `1.618` | Golden Ratio for layouts. |
| `--ratio-silver` | `1.414` | Silver Ratio for scales. |
| `--baseline` | `1rlh` | Base unit of vertical rhythm. |
| `--space` | `var(--baseline)` | Base spacing. |
| `--space-[1-12]` | `var(--space) * n` | Modular spacing scale. |
| `--scale-[2-8]` | `modular scale` | Exponential typographic scale. |
| `--line-width` | `~42rem` | Optimal reading width (measure). |
| `--radius` | `--leading` | Border radius consistent with rhythm. |

### 🎨 Colors (`packages/styles/_standard-02-color.scss`)

OKLCH-based system generating harmony from `--color-accent`.

| Semantic Token | Description |
| :--- | :--- |
| `--color-background` | Canvas background (paper in light, retro black in dark). |
| `--color-foreground` | Primary text color. |
| `--color-accent` | Brand/action color (generates all other colors). |
| `--color-surface` | Card/container background. |
| `--color-border` | Subtle borders. |
| `--color-[green\|red\|yellow\|blue]` | Pigment colors derived from accent. |
| `--color-success\|error\|warning` | Semantic states. |

### 🛠 SCSS Breakpoints

- `$mobile`: 600px
- `$small`: 768px
- `$large`: 1024px
- `$wide`: 1440px

---

## 💡 Notes for AI

- **Module Integration**: Standardized on *“Module”* terminology (formerly Folios/Spores).
- **Actions**: Core actions are now fully decanted into their respective modules and aggregated via `virtual:standard/actions`.
- **Data Model**: Business logic belongs in models (`model/`) or `core/` helpers. Astro components are reserved for rendering.
- **Typography**: Respect vertical rhythm by using `var(--space-*)` for margins and `var(--scale-*)` for font sizes.

---

## 🔗 Liens & Normes

Ce paquet implémente les principes directeurs de l’écosystème Standard. Pour plus de détails sur le fonctionnement global, consultez les documents suivants :
- **Architecture Système** : [4.1 Architecture](../../apps/stnd.build/modules/manual/content/4-system/4.1-architecture.md)
- **Principes de Code** : [4.2 Code Standards](../../apps/stnd.build/modules/manual/content/4-system/4.2-code-standards.md)
- **Normes de Documentation** : [4.9 Normes README](../../apps/stnd.build/modules/manual/content/4-system/4.9-readme-standard.md)
- **Pilier Central** : [STANDARD.md](../../STANDARD.md)
- **Entrée Monorepo** : [README.md](../../README.md)
