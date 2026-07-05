# The Standard Framework

> **@stnd** is a modular Astro framework for building beautiful websites with classical typography, a module system, and edge-first architecture. It provides a comprehensive suite of packages for aesthetic web development, module management, and fine-art typography.

---

## 🚦 Road to Public Release

> The framework is mature. What remains is **convergence** — making the *declared*
> and the *real* match, because a public release is the moment a stranger reads
> the docs and takes us at our word. Each phase ends with a **verifiable** exit
> criterion, not a feeling. Anything not in a `- [ ]` below waits until after the
> release. The **desert test** (Phase 3) is the north star: when it passes in CI,
> we are releasable — everything else is polish.
>
> These items roll up into **[[PROJECTS]]**. Per-package specifics live in each
> package's own `README.md` (its "What's next — open" section).

### Phase 0 — Decide the release contour *(a conversation, not code)*

- [ ] **What ships?** The `@stnd/*` npm packages + the CLI + the stnd.build docs,
      or the CLI-that-scaffolds first (packages follow)? *Recommendation: the CLI
      is the product of the release — `npx @stnd/cli new my-garden` working end to
      end is the whole promise.*
- [ ] **Versioning unit.** Today it's a zoo (core 0.22.1, press 0.7.0,
      launcher/lab 1.0.0, most at 0.5.0). Pick: independent versions via changesets,
      or lockstep (everyone → 0.9.x, public release = 1.0.0 together).
      *Recommendation: lockstep — an opinionated framework versions as a whole.*
- [ ] **Is the `@stnd` npm org reserved?** Verify before investing the rest.
- **Exit:** three decisions written into this README.

### Phase 1 — The Truth *(converge doc ↔ code)*

- [x] **Repair the CLI** — module vocabulary (`stnd new` / `stnd module`),
      rebuilt garden template (server + Cloudflare, real version ranges, a
      starter `pages` slice), `templates/` now in the published `files`, dead
      commands + unused deps removed. Verified: scaffold → build → prerendered
      HTML. Remaining CLI items (npm desert test) are Phase 3/4-gated. See
      [bin/README.md](bin/README.md).
- [x] **Purge dead deps from core** — removed 21 unused third-party deps
      (`astro-icon`, `pdfjs-dist`, `html-to-md`, `dotenv`, `unist-util-visit`,
      `toposort`, `modern-normalize`, `dompurify`, `linkedom`, `markdown-it*`,
      `prismjs`, `yaml`, `@astrojs/check`, the 6 `@fontsource*`, `wrangler`).
      Both apps still build. *(Note: knip still flags the `@stnd/*` workspace deps
      as "unused" — false positive from core's dynamic `require.resolve` alias
      loop; those are load-bearing. Resolving that is the Phase 2 core paradox.)*
- [x] **Fix core's silent no-op** — `prefetch` + `experimental.clientPrerender`
      moved off the ignored integration object into `updateConfig`, so every
      Standard app now actually prefetches + speculatively prerenders. Valid in
      the pinned Astro 7.0.3. See [standard.js](core/standard.js).
- [x] **Sweep the debris** — deleted `core/src/___collections.___js` and its
      broken `./collections` export; deleted the dead `client-toast` module;
      pruned `@stnd/client`'s 8 broken `./modules/*/client` export paths + its
      unused `wrangler` dep.
- [ ] **Decide `@stnd/views`** — no package.json (not importable as `@stnd/views`,
      consumed by path). Give it one or fold into `@stnd/launcher`. See
      [views/README.md](views/README.md).
- [x] **The 25-README sweep** — every package README checked claim-by-claim
      against the code. Fixed dead import paths (`virtual:standard/*` →
      `virtual:stnd/*`, `@stnd/modules/Hook.astro` → `@stnd/core/Hook`), fictional
      APIs (`ai`'s `new AI()`, `cloudflare`'s `cfImage`, `dom`'s `slugify`,
      `ui`'s Icon/Lottie which live in `@stnd/icon`), a broken account code fence,
      wrong launcher view paths, and invalid SCSS. Deleted `utils/___store.___js`
      debris. `themes`/`fonts`/`loader`/`server`/`press`/`store`/`log` were already
      accurate. Missed 3 stray `virtual:standard/*` mentions the first time
      (`core/README.md`, `apps/stnd.gd/modules/README.md`'s import example) —
      caught by the checker below on its very first real run, which is exactly
      the point of it.
- [x] **Mechanical dead-reference check** — `scripts/check-dead-references.mjs`
      (data-driven list of known-dead identifiers, code + manifests only, not
      docs) wired as a local `.git/hooks/pre-commit` and `pnpm check:dead-refs`.
      Verified end-to-end: a real `git commit` with a dead import gets blocked.
- **Exit:** `pnpm build` green on stnd.gd + stnd.build ✅; no core third-party dead
  deps ✅; no README documents a dead import path ✅.

### Phase 2 — The Architecture *(settle the doctrine)*

- [x] **Resolve the core paradox** → **decided: sanctioned meta-package.** Core's
      code imports only log + utils; it *declares* the framework so one install
      brings everything. Documented in the Import Hierarchy section above.
- [x] **Complete core's alias list** → done by making it **dynamic**: the alias
      set is now derived from core's declared `@stnd/*` deps, so it can never
      drift. `@stnd/icon` added to core deps (Gold Standard loads it).
- [x] **Repatriate `adeSsrDeps`** → **done: split into `@stnd/cloudflare`.** The
      framework/workerd deps ship as the exported `ssrDepsPlugin` from
      `@stnd/cloudflare`; app-specific deps (stripe, better-auth, codemirror…)
      pass in via `ssrInclude`/`clientInclude`. Exact same dep union as before —
      dev behavior unchanged. *(Dev-only plugin; not exercised by `pnpm build`, so
      confirm with `pnpm dev` on stnd.gd.)*
- **Exit:** the Import Hierarchy section describes reality ✅; no framework plugin
  lives in an app config ✅.

### Phase 3 — The Newcomer Experience *(the heart of the release)*

- [ ] **The desert test** — on a bare dir *outside the monorepo*:
      `npx @stnd/cli new my-garden && cd my-garden && pnpm install && pnpm dev`
      yields a beautiful page; `pnpm build` yields a Cloudflare-deployable. Then
      freeze it as a CI test (`packages/bin/test/desert.test.js`) so it never
      re-rusts.
- [ ] **Modernize the garden template** — modules vocabulary throughout,
      trimmed `moduleLoad` (Gold Standard is automatic), a real landing page that
      shows off the typography. The first `pnpm dev` should say *wow*.
- [ ] **`stnd module <name>`** (ex-folio) scaffolds a working vertical slice in an
      existing garden.
- [ ] **Decide the content path** — does a scaffolded garden point at an Obsidian
      vault (`@stnd/loader/vault`) or local `content/`? The answer defines the
      audience.
- **Exit:** the desert test passes in CI, on a machine that never saw utopie.

### Phase 4 — The Publication *(npm mechanics)*

- [ ] **Per-package publish hygiene** — `files` field (never publish the
      template's symlinked node_modules!), real `license`, real `repository`
      (goodbye `yourusername`), verified `exports` maps.
- [ ] **Release pipeline** — changesets or a lockstep script, GitHub Actions CI
      (build → test → publish), and bin's `prepublishOnly` running a real test
      instead of `--help`.
- [ ] **Publish as `0.x` first** — a public release is not a 1.0. Keep a season
      of feedback before freezing the API. "No backward compatibility" lives fine
      in 0.x; it dies at 1.0.
- **Exit:** `npm install @stnd/core` works from outside; one git tag = one
  reproducible release.

### Phase 5 — The Showcase *(public docs — parallel with 3–4)*

- [ ] **Audit the Manual (stnd.build) against the code** — every page verified.
      Every framework `throw` must have its `/manual/<slug>` page (Law #7).
- [ ] **A Getting Started that *is* the desert test** — install docs and CI test
      are the same path, so the docs can't lie.
- [ ] **The "why" page** — what sets Standard apart from an Astro theme: the four
      invariants, the Gold Standard, vertical modules.
- **Exit:** a stranger goes from stnd.build to a deployed garden without opening
  the repo.

### Phase 6 — The Threshold *(release week)*

- [ ] **Security pass** — `@stnd/account`/BetterAuth config reviewed, secrets
      never in `wrangler.toml` (Law #8), headers module verified.
- [ ] **Performance pass** — Lighthouse a scaffolded garden (beauty-by-default
      includes speed, Respect #2).
- [ ] **Final `pnpm build`** of both apps + desert test, then tag, publish, announce.

**Order of battle:** Phases 1 → 2 → 3 are sequential (truth before architecture,
architecture before experience). 4 and 5 parallelize with the tail of 3. 6 is a
week, not a phase. The project's real risk isn't technical — it's *scope creep in
flight*; the guardrail is that every phase has a verifiable exit and everything
outside a `- [ ]` waits for post-release.

---

## 📖 README Convention

Every package README should have, in this order:

1. **Title + one-liner** — what it is, in framework terms (existing).
2. **`## ELI5`** — the same thing explained with zero jargon: what problem it
   solves, how to install it, the smallest possible usage example. Written for
   Francis-in-six-months, not for an AI agent.
3. **API / usage docs** — the existing detailed sections (kept as-is; this is
   what makes the docs useful to an agent or a contributor).
4. **`## Notes / Observations`** — a running scratchpad. Jot down anything
   noticed in passing — a quirk, a "why is this like this", an idea. No
   structure required; append freely.
5. **`## Todo`** — actionable items (renamed from "What's next — open" where
   that existed; same thing, same rollup into [[PROJECTS]]).

Add sections 2, 4, 5 as you touch a package — no need to do all 25 at once.

**Done:** `server`, `cloudflare`, `core`, `styles`, `themes`, `modules`.
**Remaining** (do a few at a time, whenever): `account`, `art`, `client`, `dom`,
`fonts`, `icon`, `ingest`, `lab`, `launcher`, `layout`, `loader`, `log`, `press`,
`store`, `ui`, `utils`, `views`. `icon` is intentionally last — Francis doesn't
manage that one day-to-day and isn't sure yet how it all fits together, so its
ELI5 needs a proper look, not a rushed one.

---

## 📦 Package Architecture

### SHARED Layer (Pure utilities — imports nothing with opinions)

| Package            | Description                                                                          |
| :----------------- | :----------------------------------------------------------------------------------- |
| **`@stnd/log`**    | Scoped, colorful logging utility for server and client side.                         |
| **`@stnd/utils`**  | Pure utility functions: strings, dates, slugs, CSS sanitization. No business logic.  |
| **`@stnd/dom`**    | Pure HTML DOM utilities (server via linkedom, browser native): extract, transform.   |
| **`@stnd/styles`** | CSS fine-art typography framework, tokens, and golden-ratio-based design system.     |
| **`@stnd/fonts`**  | Curated collection of high-quality open-source typefaces (self-hosting font modules). |
| **`@stnd/themes`** | Complete design variations (academic, editorial, humanist, technical, etc.), built as Standard modules. |

### CORE Layer (Infrastructure — imports SHARED only)

| Package             | Description                                                                                            |
| :------------------ | :----------------------------------------------------------------------------------------------------- |
| **`@stnd/server`**  | Server infrastructure: StandardRoot, StandardModel, auth (JWT/sessions), CORS, errors, i18n.           |
| **`@stnd/core`**    | The Astro integration orchestrator. Bootstraps modules, virtual modules, and configuration injection.  |
| **`@stnd/modules`** | Module system: loader, virtual module generators, Hook component, content collections helper.          |
| **`@stnd/store`**   | Runtime provide/inject service registry — shared reactive state across modules, no props drilling.     |

### FEATURE Layer (Capabilities — imports CORE + SHARED)

| Package                | Description                                                                                          |
| :--------------------- | :---------------------------------------------------------------------------------------------------- |
| **`@stnd/press`**      | Markdown → beautiful HTML: rendering engine, typography transforms, Obsidian callouts, code highlighting. |
| **`@stnd/ingest`**     | Document-to-Markdown converter (DOCX, PDF, HTML, RTF) — feeds `@stnd/press`.                          |
| **`@stnd/loader`**     | Astro Content Collection loaders: `@stnd/loader/vault` (Obsidian vault) and `@stnd/loader/notion`.    |
| **`@stnd/client`**     | Client-side utilities: keyboard shortcuts, gestures, clipboard, image zoom, e-ink detection.          |
| **`@stnd/icon`**       | Unified icon system (Phosphor, MingCute, Lottie) for Astro + Svelte. *(UI primitive)*                 |
| **`@stnd/ui`**         | Reusable UI components (Astro + Svelte). *(UI primitive)*                                             |
| **`@stnd/art`**        | Generative identity-aware art components (seeded avatars, visual identities).                         |
| **`@stnd/layout`**     | Base layouts: Meta, Base, Encrypted.                                                                  |
| **`@stnd/launcher`**   | Universal command palette engine (Svelte).                                                            |
| **`@stnd/views`**      | Shared full-screen Svelte views (Navigator, Settings) for the launcher. *(No package.json yet — consumed by path.)* |
| **`@stnd/account`**    | Self-contained authentication module (BetterAuth): Google OAuth, passkeys, sessions.                  |
| **`@stnd/cloudflare`** | Cloudflare integration: image optimization, `ssrDepsPlugin` dev-server fix.                            |

### DEV Layer

| Package         | Description                                            |
| :-------------- | :----------------------------------------------------- |
| **`@stnd/lab`** | Development tool: live CSS token inspector and editor. |

### APP Layer

| Package         | Description                                                                                             |
| :-------------- | :------------------------------------------------------------------------------------------------------ |
| **`@stnd/cli`** | `stnd` scaffolding CLI (in `packages/bin/`): `stnd new` bootstraps a garden, `stnd folio` scaffolds a vertical slice. *(Under review — templates still use the pre-rename `folio` vocabulary.)* |

---

## 🔀 Import Hierarchy (Strict)

```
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
> "features never import features": they're composable visual primitives, so a
> feature UI importing `@stnd/icon`'s `Icon` or `@stnd/ui`'s `Avatar` is reuse,
> not coupling. The rule that still holds absolutely: never reach into another
> feature's *logic*. Composing a component ≠ depending on a feature.

> **On `@stnd/core` — the sanctioned meta-package.** Core's `package.json` lists
> almost every `@stnd/*` package as a dependency, which looks like it breaks
> "CORE imports SHARED only." It doesn't: core's *code* imports only `@stnd/log`
> and `@stnd/utils`. It *declares* the rest so that a single `install @stnd/core`
> brings the whole framework, and so it can register their Vite aliases. Those
> aliases are derived directly from core's declared `@stnd/*` deps (not a
> hand-kept list), so the set can never drift. Core is the one package allowed to
> know about all the others — that is its job as the integration orchestrator.

---

## 🚧 No Assumption Bleed (behavioral isolation)

The import hierarchy above prevents **static** coupling. This rule prevents the
**behavioral** kind — the leak that import rules don't catch.

> **A shared code path must not bake an assumption that is true for only one app
> or one content source.** Per-app intent is declared in that app's config;
> shared code stays source-agnostic.

The smell: a global plugin, a default, or a registry entry that "knows" where
files live, what a URL looks like, or how one app is wired — and then runs for
everyone. It works for the app it was written against and silently corrupts the
others. (See [ADR-0001](https://stnd.build/manual/adr/0001-image-pipeline): a
global image plugin assumed every image was a loose vault file and rewrote
Standard Garden's `/cdn/…` URLs into dead `/assets/vault/…` paths.)

How to stay clean:

- **Declare, don't assume.** If behavior differs per app, it's config the app
  sets — not a branch a shared module guesses. Prefer *presence of data = mode*
  over a module silently activating.
- **Source-agnostic shared code.** A package processes what it's given; it does
  not encode where one app's bytes live or how one app serves them.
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
| `@stnd/utils/stores.js`             | **`@stnd/modules/toast`** + **`@stnd/store`** | Toast is a module; shared state uses the provide/inject store |
| `@stnd/utils/eink.js`               | **`@stnd/client/eink`**              | 100% client-side (window, document, navigator)               |
| `@stnd/utils/document-converter.js` | **`@stnd/ingest`** | Content transformation with heavy deps (mammoth, pdfjs-dist) |
| `@stnd/utils/collections.js`        | **removed** → **`@stnd/loader`**     | The `defineStandardCollection` helper was dropped; content loads via `@stnd/loader/vault` / `@stnd/loader/notion` |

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

// Toasts (was stores.js) — toast is now a Gold Standard module
// OLD: import { toastStore } from "@stnd/utils/stores"
// NEW:
import { toast } from "@stnd/modules/toast/toast.js";
toast("Note published!", "success");
// Shared reactive state now goes through the runtime store:
import { provide, inject } from "@stnd/store";

// Document conversion
// OLD: import { convertDocumentToMarkdown } from "@stnd/utils/document-converter"
// NEW:
import { convertDocumentToMarkdown } from "@stnd/ingest";

// Collections — the defineStandardCollection helper was removed entirely.
// Content loading now goes through the Astro content-collection loaders:
import { vaultLoader } from "@stnd/loader/vault";
// (see @stnd/loader — vaultLoader / notionLoader)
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

      // Gold Standard modules load automatically (see GOLD_STANDARD_MODULES
      // in @stnd/core/standard.js — the code is the source of truth):
      //   system UI    — toast, confetti, lab, launcher
      //   styles/fonts — styles, fonts/inter, fonts/source-serif-4, fonts/ibm-plex
      //   client       — copy-buttons, image-zoom, scroll-wrappers
      //   content      — mermaid, math, prism
      //   SEO          — robots, headers, manifest, sitemap
      //   assets       — @stnd/icon/module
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

1.  **Bootstraps the Module System**: Scans `modules/` and loads definitions.
2.  **Configures Vite**: Sets up aliases (`@stnd/*`, `@modules`), virtual modules, and styling.
3.  **Injects the Gold Standard**: Security headers, robots.txt, sitemap, manifest — all automatic.
4.  **Orchestrates Middleware**: Chains middleware from all loaded modules.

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
import Hook from "@stnd/core/Hook";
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
- `copy-to-clipboard.js` / `copy-buttons.js` — Clipboard operations and copy-button injection
- `deep-link.js` / `generate-text-fragment-url.js` — Text fragment URL generation
- `eink.js` — E-ink display detection and mode switching
- `image-zoom.js` — Click-to-zoom for content images
- `scroll-wrappers.js` — Scrollable-region wrappers for wide content
- `prism.js` — Prism syntax-highlighting client runtime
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
- `timeAgo(timestamp)` — Relative time ("5m ago")

### Data & Logic

- `deepMerge(target, ...sources)` — Deep object merging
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
