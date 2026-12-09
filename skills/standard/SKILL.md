---
name: standard
description: Build, extend, and review applications, vertical-slice modules, components, and themes using the Standard framework (@stnd/*). Use whenever creating or editing a Standard app (Astro/Cloudflare or Node/Docker SSR), adding a feature module under modules/, writing UI components or CSS with @stnd/styles tokens, authoring Markdown themes, or checking compliance with Standard's architectural laws.
---

# Standard — Developing with the `@stnd/*` Framework

> Single source of truth: read [`utopie/README.md`](../../README.md), [`packages/README.md`](../../packages/README.md), and the target app's local `README.md` before changing code. When `@stnd/mcp` is available, query it for live tokens, hooks, and compliance audits instead of guessing.

## 1. Vertical-Slice Module Architecture (`modules/`)

All application logic lives in `modules/` as self-contained vertical slices — `src/` stays minimal (only Astro-mandated `content.config.ts` and `env.d.ts`). Deleting a feature module folder must cleanly remove that feature without breaking the app.

```text
apps/<app>/
├── astro.config.mjs      # standard({ moduleFolder: "modules", ... })
├── modules/
│   ├── core/             # role: "foundation" — Base layout, middleware, shared models
│   └── <feature>/        # role: "feature" — index.module.js, routes/, components/, lib/
└── src/                  # Astro-mandated files only
```

### Non-negotiable dependency laws (enforced by `pnpm check`)

1. **Law #4 — Features depend on Core, NEVER Core on Features (`ERR_FOUNDATION_IMPORTS_FEATURE`).** A `role: "foundation"` module (`core`) must never import a `role: "feature"` module. If `core` needs content from a feature, open a `<Hook zone="core:<name>" />` in `core` and register `hooks: { "core:<name>": ["./Component.astro"] }` in the feature's `index.module.js`, or move the route into the feature module itself.
2. **Feature routes belong in feature modules** (`check:core-routes`): never register feature routes (`/login`, `/api/*`, feature pages) inside `modules/core/index.module.js`.
3. **No cross-feature internal imports:** features import `@modules/core/*` and `@stnd/*` utilities, never another feature's internal business logic. To trigger another feature's action from UI, invoke it through `@stnd/launcher`'s `registry` or a hook.
4. **No business logic in `.astro` routes:** keep domain logic in module models/libs and render via clean `.astro` / `.svelte` components.
5. **No backward-compatibility shims:** Standard is pre-release. Delete dead code and legacy aliases instead of keeping fallbacks.

## 2. The 4-Layer Design System (`@stnd/styles` & `@stnd/themes`)

Design decisions live ONLY in Layer 0 (framework) or Layer 2 (themes):

- **Layer 0 (`@stnd/styles`)**: golden-ratio type scale, vertical rhythm (`--space-N` / `--space-dN`), OKLCH color roles, radii, elevation.
- **Layer 1 (`.stnd-adapter`)**: app-specific DOM mapping ONLY (Obsidian, Reveal, editors) — zero literal colors, sizes, or spacing.
- **Layer 2 (`@stnd/themes`)**: authored once as Markdown notes (`<name>.md` with `type: theme`), compiled one-way by `_scripts/build.js`.
- **Layer 3 (Per-note overrides)**: frontmatter tokens winning per key at render time.

### Styling rules (enforced by `lint:colors` & `lint:markup`)

- **Zero literal colors** (`#hex`, `rgb()`, `rgba()`, `hsl()`) in component CSS or templates. Use semantic roles (`--color-foreground`, `--color-background`, `--color-surface`, `--color-muted`, `--color-border`, `--color-accent`, `--color-on-accent`, `--color-error`, `--color-warning`, `--color-success`, `--color-info`) and `color-mix(in oklch, var(--color-x) 10%, transparent)`.
- **Zero literal lengths** for spacing or radii: use `--space-N` / `--space-dN`, `--radius-sm` / `--radius` / `--radius-lg` / `--radius-full`, `--shadow-sm` / `--shadow-md`, `--z-*`, `--font-*`. (A `1px` hairline is the only exception.)
- **Never write `var(--token, fallback)` on a framework token** (or JS `getPropertyValue(...) || "#hex"`): if the token is missing, add it to `@stnd/styles` instead of inventing a private fallback.
- **Single source of truth per element:** either **Mode A (100% utility classes)** in HTML, or **Mode B (100% scoped `<style>`)** with zero utility classes on that element. Never mix both on the same element.
- **Semantic & native-first HTML:** never duplicate tag names in classes (`.card-header`, `.page-main`, `.sidebar-nav`); use native state attributes (`[aria-expanded="true"]`, `[aria-current="page"]`, `[disabled]`, `[open]`, `[data-active]`) instead of `.is-active` / `.is-open`.

### Shared component vocabulary

- **Buttons:** `<button>` is primary by default (never `.primary`). Variants: `.accent`, `.outline`, `.ghost`, `.link`, `.destructive`, `.icon`. Place buttons in a card `<footer>` or button group, never loose inside a body.
- **Cards:** `<article class="card">` with optional `<header>` (title only; icons outside heading sized `width="1cap" height="1cap"`), a plain `<div>` body, and optional `<footer>` (`.flex-right` / `.flex-left`).
- **Icons & Loaders:** zero emoji in UI. Use `<Icon icon="ph:..." />` (`@stnd/icon/Icon.svelte`) and `<Loader />` (`@stnd/icon/Loader.svelte`) for loading states.

## 3. Runtime & Deployment Targets

- **Cloudflare Pages / Workers** (default for web apps like `stnd.gd`, `stnd.build`, `reveal.photos`): use `@astrojs/cloudflare` with `imageService: "passthrough"`, `session: false`, `ssrDepsPlugin` from `@stnd/cloudflare`, and `compatibility_flags = ["nodejs_compat", "disable_nodejs_process_v2"]` in `wrangler.toml`. Never commit secrets in `wrangler.toml`.
- **Self-hosted Node SSR / Docker** (homelab apps like `apps/pine`): use `@astrojs/node` in `standalone` mode with a declarative `compose.yaml` in `homelab/docker/<app>/`.

## 4. Verification & Docs Sync (Mandatory)

Before committing or claiming a task done:

1. **Sync code and docs in the same pass:** update the local `README.md` (and `modified:` frontmatter) whenever architecture, routes, commands, or contracts change. Never hard-wrap paragraphs in `.md` files.
2. **Run targeted tests** for the touched app/package (e.g. `pnpm --dir apps/stnd.gd test`, `pnpm --filter @stnd/utils test`).
3. **Run the full monorepo gate** (`pnpm check` — executes `turbo run check`, `test:styles`, `lint:colors --ratchet`, `lint:markup --ratchet`, `check:core-routes`, `check:module-boundaries --ratchet`, `check:dead-refs`, and `boundaries`). Fix every failing check at the source; never bypass hooks.
