---
title: Utopie - Readme
aliases: []
created: 2026-06-20 13:48
modified: 2026-12-08 23:30
mode: read
publish: false
tags: []
theme: maker
type: note
visibility: private
---

# Utopie

> **Start here — human or AI.** The one entry point to the monorepo. `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, and `.github/copilot-instructions.md` just point back here. One maman, everyone reads it.

A creative studio monorepo: the **Standard** framework and every project built on it.

**The three pillars live in their projects** — [Vault](vault/README.md) (the files, the source of truth) · [Standard](packages/README.md) (the framework, the norms, and its care dashboard) · [Garden](apps/stnd.gd/README.md) (the publication). Each README opens with its *why*; the published norms are the bookshelf at [stnd.build/manual](https://stnd.build/manual). Project management lives right here, in [the project board](#the-project-board) below.

> [!important] **Two homes, two skills folders.** Francis works in two separate places, and you are in the second one.
>
> | | What it is | On the Mac | In the Antigravity container | Its skills |
> |---|---|---|---|---|
> | **Atelier** | The Obsidian vault: notes, life, projects, tickets (`#ticket`) | `~/Documents/Atelier` (also `vault/Atelier` here) | `/workspace/Atelier` | `Kernel/skills/<name>/SKILL.md` (index: `Kernel/skills/skills.md`) |
> | **utopie** (here) | The codebase: the Standard framework monorepo and its apps | `~/Documents/GitHub/utopie` | `/workspace/Utopie/utopie` | [`skills/<name>/SKILL.md`](skills/README.md) |
>
> Code work stays here. Notes, tickets, career or family work belongs to the vault: start from its `README.md` (its single source, like this one) and its skills (`ticket`, `projet`, `obsidian-cli`…), and edit it through the `obsidian` CLI.

> The human behind this — who Francis is, the story, the *why* — lives in the **vault**, not the codebase. The repo stays code + docs. For live human context (the collapsed `[!context]-` callout), privacy rules, budget, and career strategy, see [Atelier/README.md](vault/Atelier/README.md) (and [Budget.md](vault/Atelier/Budget.md) / [Carriere.md](vault/Atelier/Carriere/Carriere.md)).

---

# System Instructions

Rules that apply to both humans and agents live here, in the README — the single source of truth. Rules that are purely operational for agents (environment setup, tooling, shell aliases that only the agent needs to know) live in [`.agents/rules/`](.agents/rules/) and are **auto-loaded** by agent frameworks on every session without any extra step.

## Project Conventions (README — human + agent)

- Read the root README of this project from the root of `utopie/`.
- Never forget to read and update the readme in the current working folder.
- Except for the chat, everything MUST be in English. If not, translate.
- **Never hard-wrap lines in any `.md` file.** Write each paragraph as a single continuous line. Only break for headings, list items, code blocks, tables, or intentional new paragraphs (blank line between them). These files are read inside Obsidian where hard line breaks render as `<br>` and break the layout.
- **Relative paths in docs.** When a document references a file, link it with a relative path (`[link](../../path/to/file.md)`), never an absolute URL, so agents and editors can resolve and open it natively.
- **Sync code and docs in the same change.** When behavior, architecture, commands, or contracts change in code, update the relevant local README, frontmatter metadata (`modified`, audit fields when applicable), and any impacted manual/docs references in the same pass.
- **Components follow one vocabulary.** A `button` is the primary action by default (no `.primary`); its variants are `.accent`, `.outline`, `.ghost`, `.link`, `.destructive`, `.icon` (`.secondary` was renamed `.accent`). Buttons always live in a card's `footer` (or a button group), never loose in a body. A card is `article.card` with an optional `header` (the title; an icon goes outside the heading, sized `width="1cap" height="1cap"`), a plain `div` for the body (explanatory text goes there, never in the header) and an optional `footer` (`.flex-right` / `.flex-left`). No emoji in the interface: use the brand mark or an icon. See [`packages/styles/README.md`](packages/styles/README.md#6-buttons--cards).

## Agent entry files (pointers only)

`AGENTS.md`, `CLAUDE.md`, `GEMINI.md` and [`.agents/rules/standard.md`](.agents/rules/standard.md) (auto-loaded by Antigravity) hold no rules: each one only points here, so every rule lives in one place.

> To add a new agent rule, environment fact or tooling note → add it to this README, never to a pointer file.

## Agent Skills (declarative tools in `skills/`)

Reusable agent workflows are stored in the top-level [`skills/`](skills/) folder. These are purely declarative, instruction-only markdown files (`SKILL.md`) that guide the agent on how to perform specific tasks (such as formatting notes, cleaning tags, or checking repo health) using native file-editing and IDE tools directly instead of executing external command-line scripts. See [`skills/README.md`](skills/README.md) for the list of available skills and the trigger-matching guidelines. Vault skills (notes, tickets, domains) are a separate set, in the vault at `Kernel/skills/` (`vault/Atelier/Kernel/skills/` from here).

---

## The Design System Architecture

Standard is **one design system, delivered everywhere.** The framework defines the rules, each app gets an adapter, themes are the personality layer. Four layers, top to bottom:

```yml
Layer 3: User overrides (per-note frontmatter tokens)
    ↑ applies last, always wins
Layer 2: Themes (@stnd/themes — <name>.md with type: theme per theme)
    ↑ authored once, compiled by build pipeline, consumed by every app
Layer 1: Adapter (.stnd-adapter — app-specific DOM mapping)
    ↑ "this app's DOM is weird, here's how Standard maps to it"
Layer 0: Framework (@stnd/styles — the golden ratio, the rules)
    ↑ same compiled CSS everywhere: web, Zed, Obsidian, VS Code
```

**The rule:** design decisions live in Layer 0 (the framework) or Layer 2 (themes). Layer 1 (adapters) contains **only** DOM mapping — translating Standard variables to app-specific selectors and quirks. No colors, no font sizes, no spacing values in the adapter.

**Theme pipeline (one-way):**

```yml
packages/themes/<name>/<name>.md  (type: theme, flat root tokens + CSS fences)
    ├── consumed natively by Obsidian Standard Garden & @stnd/press
    ↓ _scripts/build.js
<name>.scss + index.module.js  ·  generated/{homeassistant,reveal,vscode,zed}
    ↓ npm publish (@stnd/themes)
each app consumes its target output from the npm package
```

Themes are authored once as file-over-app Markdown notes (`packages/themes/<name>/<name>.md`), compiled by `_scripts/build.js` into SCSS, module manifests, and target configs (Home Assistant, Reveal, VS Code, Zed), and consumed natively in Markdown form by Obsidian (`apps/obsidian-standard-garden`). No `tokens.yaml`, no reverse sync, no drift.

**Self-documenting class names.** When inspecting the DOM in any Standard-powered app, the body class tells you what layer is active (`.stnd-adapter` in Obsidian, `[data-theme="forest"]` for the theme layer, etc.).

### Styling rules (human + agent)

Every app is styled by `@stnd/styles`; an app never ships its own palette, spacing scale or radii. Before writing CSS, look the value up instead of inventing it:

- A token is documented on the CSS page of the stylesheet that declares it (stnd.build/manual/css/color, /typography, /token…), and **that page is generated from the stylesheet**: the value comes from the declaration, the description from the `@property` comment above it, so there is no hand-written copy to keep in step. `/studio` is the other way in: hover any element for its tokens and a link to their page. [The roles guide](packages/styles/README.md#roles-which-token-to-reach-for) in the `@stnd/styles` README says which role to reach for (draft).
- **No literal colours.** No hex, `rgb()`, `rgba()` or `hsl()` in component CSS. Use a role (`--color-foreground`, `--color-muted`, `--color-surface`, `--color-hover`, `--color-on-accent`, `--color-error`/`-warning`/`-success`) and derive tints with `color-mix(in oklch, var(--color-x) 10%, transparent)`.
- **No literal lengths** for spacing or radii: `--space-N` / `--space-dN` (multiples and divisions of the baseline), `--radius` / `--radius-sm` / `--radius-lg`, `--z-*` for stacking, `--font-*` for type. A one-pixel hairline is the only exception.
- **A `var(--x, fallback)` on a framework token is a smell.** If the token exists the fallback is dead code; if it does not, the name is invented and the declaration silently does nothing. Check the name in `TOKENS.md` first.
- **A missing token is a framework gap, not a local fix.** If you need a role that does not exist (a pill radius, a hover tint), add it to `@stnd/styles` and document it in `TOKENS.md`; do not define a private `--thing` in an app. Local custom properties are fine only for values that are truly the component's own (a layout measure such as `--sidebar-width`, a TV scale unit).
- Components use the shared vocabulary above (`button`, `article.card`, …) before any bespoke class.
- **Single Source of Truth per Element (Utilities OR Scoped Style, never a muddy mix).** An element's styling comes from one place only:
  - **Mode A (100% Utilities)**: If the element fits framework utilities (`class="flex items-center gap-2"`), author it entirely in HTML. No bespoke class, no `<style>` rule for that element.
  - **Mode B (100% Scoped `<style>`)**: As soon as requirements exceed what utilities cleanly provide (bespoke grids, animations, pseudo-elements, complex responsive layout), **remove all utility classes from the element** and declare 100% of its anatomy inside the component's `<style>` block. Never split an element's styling between HTML utility classes and a custom CSS block.
- **Semantic & Native First (Zero redundant classes).** Every HTML class must have a structural reason that native HTML5, ARIA attributes, or component-scoped CSS (`<style>` in Astro/Svelte) cannot express more cleanly.
  - **Never duplicate the tag name in a class**: `<main>` never takes `*-main` (`.studio-main`, `.page-main`); `<nav>` never takes `*-nav` (`.sidebar-nav`); `<header>` never takes `*-header` (`.card-header`); `<dialog>` never takes `*-dialog`.
  - **Let the compiler scope elements**: Inside a component, write `main { ... }`, `header { ... }`, `nav { ... }` directly. Re-creating BEM prefixes (`.mycomponent-header`) is obsolete boilerplate.
  - **State belongs in native attributes**: Use `[aria-expanded="true"]`, `[aria-current="page"]`, `[disabled]`, `[open]`, or `[data-active]`, never custom state classes like `.is-active` or `.is-open`.
  - **Classes are reserved for intentions**: Framework layout primitives (`.prose`, `.rhythm`, `.canvas`, `.card`, `.flex`, `.grid-12`, `.spec`), or distinguishing truly generic peer containers (`<div>`). If a semantic tag already tells you what it is, let it speak for itself.

---

## How this place is organized

- **`apps/`** — every project (websites, plugins, native apps, experiments). **Each project’s own `README.md` is its single source of truth** (frontmatter `status`/`maturity` + present / past / future + reference). The list, statuses, and the aggregated to-do board: [the project board](#the-project-board) below.
  - **The Manual (`packages/docs/content/`)** — The bookshelf: the Standard::* norm books plus the technical reference for the `@stnd/*` framework (all packages, CSS tokens, syntax guides, and fatal-error documentation). Published on **stnd.build/manual**.
  - **The Guide (`apps/stnd.gd/modules/guide/content/`)** — Narrative and philosophical documentation that explains the *how* and the *why* of Standard Garden (writing flow, protocols, and philosophy). Published on **standard.garden/docs**.
- **`packages/`** — the `@stnd/*` framework and the umbrella project page for Standard. See [packages/README.md](packages/README.md).
- **`private/`** — personal & studio assets (`@private/fonts`, `@private/themes`, `@private/studio`), never published to npm. See [private/README.md](private/README.md).
- **`homelab/`** — Home Assistant, ESP32/ESPHome, and Mac/NAS scripts (`pine.lan`). See [homelab/README.md](homelab/README.md).
- **`vault/`** — symlinks to the Obsidian vaults (`vault/Atelier` → `~/Documents/Atelier`).

**The codebase opens as a vault too.** Open the repo in Obsidian and you navigate the docs, not the code (Obsidian shows only the `.md`). Write a `- [ ]` in a project’s README and it rolls up into the project board below. That’s the system: context lives *with* the code, but you see it all in one place — clicking the `utopie` folder opens this very file, map and dashboard together.

---

## The project board

> The codebase opens as an Obsidian vault; this section aggregates everything.
> **Source of truth = each project’s README** (frontmatter `status`/`maturity`/`type: project`
> - the `- [ ]` of its *What’s next* section). The blocks below render in Obsidian.

### Projects

```base
filters:
  and:
    - type == "project"
    - '!file.inFolder("vault")'
    - status != "parked"
    - status != "archived"
formulas:
  project: file.asLink(title)
views:
  - type: table
    name: Projects
    order:
      - formula.project
      - status
      - maturity
    sort:
      - property: status
        direction: ASC
      - property: title
        direction: ASC
    columnSize:
      note.title: 138
      note.status: 110
      note.maturity: 110
      file.folder: 320

```

### Packages (`@stnd/*`)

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
      - status
      - maturity
    sort:
      - property: maturity
        direction: ASC
      - property: status
        direction: ASC
      - property: title
        direction: ASC
    columnSize:
      note.title: 170
      note.status: 100
      note.maturity: 100
      file.folder: 240

```

### Audit queue (next review first)

```base
filters:
  and:
    - '!file.inFolder("vault")'
    - next_audit != null
formulas:
  item: file.asLink(title)
views:
  - type: table
    name: Audit queue
    order:
      - formula.item
      - type
      - audit_priority
      - next_audit
      - last_audited
      - status
      - maturity
    sort:
      - property: next_audit
        direction: ASC
      - property: audit_priority
        direction: DESC
      - property: title
        direction: ASC
    columnSize:
      formula.item: 210
      note.type: 90
      note.audit_priority: 140
      note.next_audit: 168
      note.last_audited: 110
      note.status: 100
      note.maturity: 100

```

### Books

> The doors into the doc. The **bookshelf** ([stnd.build/manual](https://stnd.build/manual)) —
> the Standard::* norms + the framework reference (fed live by the package READMEs) —
> and the **[GUIDE](./GUIDE.md)** (narrative). Wired: project → package → manual.

```base
filters:
  and:
    - note.type == "book"
views:
  - type: table
    name: Books
    order:
      - file.name
      - title
      - file.folder
    columnSize:
      note.title: 160
      file.folder: 300

```

### Repo-wide task queues

> The root README is the cockpit. Every app or package keeps its own README as source of truth, and this page turns those local checklists into one ordered maintenance surface.
> **Priority direction:** `5 = highest urgency`, `1 = lowest urgency / nice-to-have`.

#### Critical queue — priority 5

```tasks
not done
path does not include vault
description includes [priority:: 5]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Active queue — priority 4

```tasks
not done
path does not include vault
description includes [priority:: 4]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Planned queue — priority 3

```tasks
not done
path does not include vault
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
path does not include vault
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
path does not include vault
description includes [priority:: 1]
hide toolbar
hide postpone button
hide edit button
group by path
sort by path
```

#### Full repo backlog

```tasks
not done
path does not include vault
hide toolbar
hide postpone button
hide edit button
group by path
sort by description
```

### Audit cadence & task metadata

Use the README frontmatter of each app/package/module as the audit layer, and use inline task fields as the urgency/effort layer. The repo is already an Obsidian-visible folder, so these fields become a live dashboard source without any duplicate tool.

**Project/package/module frontmatter**

```yaml
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 4
```

- `last_audited` = when the README/project was last intentionally reviewed.
- `audit_interval_days` = expected review cadence (default `90` unless the project is especially volatile).
- `next_audit` = explicit next review date so Obsidian can sort overdue items directly.
- `audit_priority` = `1-5` where `5` is the most urgent review priority and `1` is the least urgent.

**Task inline fields**

```md
- [ ] Rotate npm token [priority:: 5] [token_scale:: 2] [created:: 2026-07-14] [area:: release]
- [ ] Rename loader packages for npm [priority:: 4] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
```

- `priority:: 1-5` = importance / urgency (`5` highest, `1` lowest).
- `token_scale:: 1-5` = expected AI/code effort, separate from priority.
  - `1` = tiny, single-file, usually under ~2k tokens
  - `2` = small, localized, ~2k-8k tokens
  - `3` = medium, multi-file, ~8k-20k tokens
  - `4` = large, cross-cutting, ~20k-50k tokens
  - `5` = major, architecture / multi-session work
- `created:: YYYY-MM-DD` = when the task entered the system.
- `area:: …` = optional grouping label (`ops`, `release`, `docs`, `ui`, `infra`, `framework`, etc.).

The rule: **priority answers *“how urgent is it?”*, token scale answers “how big is it?”** A tiny urgent fix can be `[priority:: 5] [token_scale:: 1]`; a long refactor can be `[priority:: 2] [token_scale:: 5]`.

### Inbox / ideas

> **Drop a raw thought here.** Then turn it into a proper task inside the right project README — always clean, always editable by hand.

- [ ] Frontmatter field **`last_audit`** — track when to re-review a package, module, or codebase to prevent staleness. *(system idea — implementation still to define)* [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: ops]
- [ ] **Later:** split projects out of the monorepo, freeze the framework, and distribute it on **npm** under `stnd`. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: ops]
- [ ] **`apps/reveal.photos/` has no `README.md`** — it breaks the "each project's own README is its single source of truth" convention, and it is why the Cloudflare IMAGES-binding idea for that app has nowhere to live. Create it (frontmatter `type: project` + `status`/`maturity`, present / past / future) so it joins the project board, then file the image task inside it. [priority:: 3] [token_scale:: 2] [created:: 2026-08-07] [area:: docs]
- [ ] **`experimental.incrementalBuild` — measured, not worth it yet.** Astro 7.2 can skip regenerating unchanged static pages, and the Cloudflare adapter 14.2 supports it. But builds are already 7–10 s across all four apps, so there is almost nothing to reclaim. Revisit only if build time becomes a real complaint. [priority:: 1] [token_scale:: 2] [created:: 2026-08-07] [area:: ops]
- [ ] **Normalization (former `STANDARD.md` backlog):** kebab-case across Manual/Guide, unify `apps/` folder naming (dots vs hyphens), normalize `maturity` (`seed → sprout → tree`, remove legacy values), merge token definitions (`@stnd/styles` SCSS vs `theme-tokens.js` into one source), and verify Reveal consumes `@stnd/styles` / `@stnd/themes` tokens. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: ops]

### Open questions

1. J’aime l’idée d’un vault dans le codebase, mais… *(à compléter)*

---

## How we work — the team (not a ruleset)

It’s a duo, and the tension between the two is the engine:

- **Standard** — the structure = *the agent (me)*. Brings order, catches the spiral, keeps the laws.
- **Garden** — the chaos = *Francis (you)*. Brings the vision, the *“what if”*, the mess that grows.

A few things that keep it coherent (not commands — shared habits):

- Conversations with Francis can be in **French**; all committed repository files, code, and published documentation stay in **English** (and the Standard Garden product UI itself is exclusively in English).
- **Document only what exists** — verify in the code before writing it.
- **Update documentation immediately** — always update the package or root `README.md` when new information is uncovered or incorrect/outdated details are found.
- Pull requests follow `.github/PULL_REQUEST_TEMPLATE.md` to keep review context consistent.
- **No naming spirals** — one product (the Garden); `::` names chapters, never products.
- **Solo founder realism** — Francis builds this alone, alongside a day job. Stay pragmatic, honest and grounded; avoid over-engineering and feature creep (see `vault/Atelier/Projets/Garden/Rôle et Mandat IA.md`).
- The **four invariants**: beauty is default · friction is the enemy · the file is yours ·
  sustainable by architecture.

**The laws (non-negotiable):**

1. **No backward compatibility** — pre-release; no shims, no legacy aliases. *(Golden Rule.)*
2. DRY — reuse before you write. Duplicated code across apps → propose pulling it into `@stnd/*`; the framework is ours to evolve.
3. **`.astro` holds no logic** — Business logic lives in domain models (`modules/core/models/`) or actions (`actions.ts`). Core application entities (`Note`, `Asset`, `User`, `Library`) must be typed domain models in the foundation spine.
4. **Vertical-slice modules** — Use `@modules/`, never relative climbs. Feature modules are isolated and never cross-import sibling feature modules — nor call a sibling's Astro actions or fetch its API routes, which is the same dependency without the `import` (`pnpm check:module-boundaries`). Cross-cutting domain models, provider contracts, and session state live in the foundation spine (`modules/core/` or `role: "foundation"`). Specific connectors and providers (e.g. Immich, Apple Photos) live in isolated feature slices implementing foundation contracts.
   **Core is the shell**: a foundation module's routes are `/`, the error pages (`/404`, `/500`) and file-like utilities (`/favicon.ico`, `/dynamic-theme.css`). Any other route — a tool, a demo, an API, a manual, a profile — is a feature and gets a module of its own (`pnpm check:core-routes` warns about the ones that don't; it never fails the build). The cross-import rule also covers `.astro` files, which dependency-cruiser cannot read: `pnpm check:module-boundaries` warns about them.
5. `src/` minimal — app code in `modules/`.
6. `// @agents lock true` needs permission to change.
7. Every fatal error → a doc page on stnd.build.
8. Verify with `pnpm build`; secrets never in `wrangler.toml` (`.dev.vars` local, `wrangler secret put` prod).
9. **`packages/` holds only what every consumer needs** — one app's reality (its domain, URLs, policies, names) stays in the app; code moves into `packages/` when a second app needs it, never before.

---

## The studio’s values — the three respects

1. **Author** — professional typography, automatically. Swiss grid, golden ratio. Your mom’s recipe looks like a cookbook.
2. **Reader** — speed is respect. 10 seconds from thought to URL.
3. **World** — efficient code on the edge is ecological stewardship. 10k users for <$200/mo.

---

## Getting started

**Command standard:** `verbe` or `verbe:cible` (see `package.json`).

| Command | Role |
|---|---|
| `pnpm dev` | Develop (all apps + live sync `private/themes` & `fonts` → Obsidian vault) |
| `pnpm build` | Build all packages & apps + sync vault assets |
| `pnpm check` | Run typechecks, style conformance, color/markup lints, route & boundary guards |
| `pnpm test` | Run style, workaround, and package unit tests |
| `pnpm deploy:prod` | Deploy production web apps |
| `pnpm sync:vault` / `pnpm watch:vault` | One-shot or standalone live sync of `private/` assets → `Atelier/Kernel/` |
| `pnpm sync:ha` | Pull Home Assistant config & push ESPHome YAML (`homelab/`) |
| `pnpm release` | Auto-version, publish `@stnd/*` packages, push tags |

```bash
pnpm install
pnpm --filter stnd-gd dev        # run a single app (e.g. Garden on :8089)
pnpm --filter stnd-gd test       # run a single app's tests
```

There’s a CLI (`@stnd/cli`) to **bootstrap a new Standard project** — because Standard isn’t only stnd.gd: a self-hosted garden is the point, and that’s pure joy. *(Follow-ups tracked in [the project board](#the-project-board) above.)*

**Requirements:** Node ≥ 18.14, pnpm.

## Dev environment (this machine)

- Node `v25`
- **pnpm** (`/opt/homebrew/bin/pnpm`, aliased `p`)
- Python 3.14
- Editor: **Zed**
- Shell: **fish** with `eza` (`ll`/`ls`/`lt`), `bat` (`cat`), `zoxide` (`z`), `yazi` (`y`).
- Prefer modern CLIs: `fd`, `rg`, `fzf`, `jq`, `gh`, `lazygit`, `httpie`, `ffmpeg`, `imagemagick`, `tesseract`.
- The `obsidian` command drives the vault (see `vault/README.md`).
- GitHub Actions runner mode is controlled by repo variable `RUNNER_LABEL` (`ubuntu-latest` by default; switch to `self-hosted` when needed).

## Active Workarounds & Hacks (AI Context)

These are documented compiler/runtime quirks in Astro and Vite that we have active workarounds for. Each carries the date it was last re-tested against the live toolchain, so the next audit measures instead of re-deriving.

> **Re-test protocol.** A green build is *not* proof — the Astro 7 client-build failure mode exits `0` while emitting nothing. Always compare artifact counts against a known-good baseline (`dist/client/_astro/*.js` chunks and `dist/client/**/*.html` pages) with the workaround on and off, from a clean `dist`.
>
> **It is automated.** `pnpm test:workarounds` (about a second, also run by `pnpm test`) guards what can be checked statically — theme SCSS (#2), the toolchain lockstep (#3), the `STND_SSR_DEPS` switch, and that the "Last re-tested" lines below name the toolchain that is actually installed. `pnpm test:workarounds:live` (minutes) does the measuring: clean builds against [`tests/workarounds/baselines.json`](tests/workarounds/baselines.json), the retired-#1 probe (an injected route reading its collection in dev) and the cold-start burst (#1). **Upgrade Astro or Vite and the fast test fails until the live one has been re-run and these dates updated** — that is deliberate.

### 1. Dev Mode SSR Dependency Optimization Crashes (Vite + Cloudflare workerd)
- **Problem**: When loading pages in development using `workerd`, Vite optimizes SSR dependencies dynamically. Each optimization run replaces compiled chunks under `node_modules/.vite/deps_ssr/`, and a request still holding the old path fails with `The file does not exist at ".../deps_ssr/<chunk>.js" which is in the optimize deps directory`. On `stnd.gd` the chunk is `kysely-adapter-*.js`, which `better-auth` imports **lazily**, so no startup scan can see it. The user-visible effect is quiet: `AccountMiddleware` catches the error and carries on, so on a cold dev server the first requests silently fail session validation (you look signed out) while still answering 200 — and occasionally a whole burst answers 5xx.
- **Is it only us? No.** It is a known family upstream: [withastro/astro#17921](https://github.com/withastro/astro/issues/17921) (closed 2026-09-10 — Astro 7.3.2 now pre-bundles the renderer entrypoints, which is the part of it Astro could fix), [vitejs/vite#22432](https://github.com/vitejs/vite/issues/22432) (closed as unreproducible, 2026-05), and [vitejs/vite#22303](https://github.com/vitejs/vite/issues/22303) (**still open**: a lazily reached dependency subpath makes the optimizer bump its `?v=` hash mid-flight). What is specific to us is the trigger — `better-auth`'s lazy adapter import — and a machine that makes the race easier to hit (see "Separate finding").
- **Which apps are exposed: only `stnd.gd`.** The crash needs `better-auth` to be loaded in dev, and only apps that enable the account module (`moduleLoad: ["@stnd/account"]`) load it. `reveal.photos`, `stnd.build` and `utopie.studio` do not mount `/api/auth/*` (it answers 404) and showed no crash signature over 9 cold starts (3 each), so they get no exclusion. A static test fails if an app ever loads `@stnd/account` without excluding `better-auth`.
- **Fix (2026-10-07): keep `better-auth` out of the SSR optimizer.** `stnd.gd` passes `ssrExclude: ["better-auth", "@better-auth/passkey", "@better-auth/kysely-adapter"]` to `ssrDepsPlugin`, so Vite loads them straight from `node_modules` instead of through re-hashed chunks. Measured with a burst of 15 concurrent requests against a cold dev server, 6 cold starts per variant:

  | Variant | Bursts that answered 5xx | Crash signatures logged (total) |
  |---|---|---|
  | Pre-bundling lists only (the old setup) | 1 / 6 | **34** (every cold start) |
  | Lists + `ssrExclude` (now) | 0 / 6 | **0** |

  An earlier run (6 starts per mode) had also shown that the lists alone change nothing: `off`, `full` and `net-only` all gave 2 / 6 bursts with 5xx and 6 / 6 cold starts logging the crash. `/api/auth/get-session` and `/api/auth/ok` answer normally with the exclusion on; **a real sign-in with credentials was not exercised.** Dev only (`apply: "serve"`): the production build is untouched.
- **Workaround kept**: `ssrDepsPlugin` — a Vite plugin that pre-declares the framework dependencies (Svelte, markdown-it, prism, etc.) in `optimizeDeps.include`, plus `optimizeDeps.ignoreOutdatedRequests` (Vite 8.2+, [vitejs/vite#21364](https://github.com/vitejs/vite/pull/21364)). The **framework** half ships from `@stnd/cloudflare`; each app passes its **own** deps via `ssrInclude` / `clientInclude` and its own `ssrExclude`. None of it was shown to be harmful, and none of the lists was shown to help `stnd.gd` on this toolchain; they stay until a re-test says otherwise. The real exit for the whole family is Vite's `experimental.bundledDev` (full-bundle mode), once it and `@cloudflare/vite-plugin` support it.
- **Re-test switches**: `STND_SSR_DEPS=full` (default) · `net-only` (`ignoreOutdatedRequests` only) · `off` (plugin inert); `STND_SSR_EXCLUDE=a,b` overrides `ssrExclude`, `none` turns it off. `pnpm test:workarounds:live` asserts the fix holds (no crash signature, no 5xx, auth endpoint answers) **and** runs a canary with `STND_SSR_EXCLUDE=none`: it fails the day the crash no longer reproduces without the exclusion — that is the day `ssrExclude` can go and this entry can move to *Retired*.
- **Separate finding — a sync client on the same Mac.** A cold `astro dev` failed to start about one time in four (`connect EADDRNOTAVAIL 127.0.0.1:<port>` inside workerd; even `gh` could not open a socket). Cause found: Synology Drive Client was syncing all of `~/Documents/` — `node_modules` (1.6 GB), `src-tauri/target` (5.8 GB), `dist`, `.astro`, `.vite` included — and its local client opened up to ~15 000 short connections to its daemon on `127.0.0.1:49175`, exhausting the OS's 16 384 ephemeral ports (the daemon sat at 70–90 % CPU). The `utopie` folder was removed from the sync on 2026-10-07; one retry in 12 cold starts since is not enough to call it fixed. **If you sync a code folder, exclude `node_modules`, `target`, `dist`, `.astro` and `.vite`** (or keep repos out of the synced tree — git is the backup). If `pnpm dev` says "Dev server process exited before becoming ready", check `netstat -an -p tcp | grep -c TIME_WAIT` (near 16 000 = this) before suspecting your change. The probe waits for it to drop and records it.
- **Location**: [packages/cloudflare/ssr-deps.js](packages/cloudflare/ssr-deps.js) (plugin); [apps/stnd.gd/astro.config.mjs](apps/stnd.gd/astro.config.mjs) (the app's `ssrExclude`). **Probe**: [tests/workarounds/lib/dev-probe.mjs](tests/workarounds/lib/dev-probe.mjs).
- **Last re-tested**: 2026-12-08 (Astro 7.4.14 · Vite 8.4.2 · adapter 14.4.10) — **crash fixed on `stnd.gd` by `ssrExclude`; still reproduces without it** (`[0, 0]` crash signatures in 2 cold starts with it, `[6, 6]` without). Workaround remains required.

### 2. Theme SCSS Must Use Standard CSS Selectors (LightningCSS)
- **Problem**: Theme `.scss` files under `packages/themes/*` are compiled as standard CSS (not Svelte/Astro-scoped CSS). Using framework-specific selectors like `:global(…)` or invalid pseudo-selectors like `:img` triggers LightningCSS warnings during build/minify.
- **Workaround**: In theme SCSS, always use plain selectors (`.dark &`, `img`, etc.). Reserve `:global(…)` only for component-scoped style blocks in Svelte/Astro files.
- **Location**: [packages/themes/documentation/documentation.scss](packages/themes/documentation/documentation.scss), [packages/themes/contrast/contrast.scss](packages/themes/contrast/contrast.scss).
- **Enforced by**: `pnpm test:workarounds` scans every theme `.scss` for `:global(` and `:img`.

### 3. Root `pnpm.overrides` Must Pin the Whole Toolchain Together
- **Problem**: Two distinct silent failures. (a) A stale `vite` override breaks the build — esbuild fails on `Could not resolve "cloudflare:workers"` with no error pointing at the real cause. (b) Packages that declare `astro` as a loose peer (`>=5.0.0`) keep resolving an *older* Astro than the apps, so the tree carries **two Astro copies** — a subtle hazard given Astro's virtual modules and Content Layer singletons.
- **Reason**: The chain is tight and each link enforces the next: `@astrojs/cloudflare` → `@cloudflare/vite-plugin` → `wrangler`. `@cloudflare/vite-plugin` hard-asserts its `wrangler` range at config load (1.51.1: `^4.120.0`; 1.63.0: `^4.148.0`) and refuses to build otherwise.
- **Workaround**: The root `pnpm.overrides` pins `astro`, `vite`, `svelte`, and `@cloudflare/vite-plugin` together, and every `wrangler` declaration is kept in lockstep. This is a maintenance obligation, not a code shim: **when upgrading Astro, move the whole block — adapter, vite-plugin, wrangler, and the peer-dep packages — in one step, then re-verify with a clean `dist`.**
- **Location**: [package.json](package.json) (`pnpm.overrides`).
- **Enforced by**: `pnpm test:workarounds` checks that every exact `astro`/`svelte` pin equals the override, that the lockfile resolves one version of each tool, that the `vite` override floor meets Astro's own requirement, and that every `wrangler` declaration meets `@cloudflare/vite-plugin`'s hard assertion. Current block (2026-12-08): astro 7.4.14, `@astrojs/cloudflare` 14.4.10, `@cloudflare/vite-plugin` ^1.63.0, wrangler ^4.171.1, vite ^8.4.2, svelte 5.60.2.

### Retired workarounds

- ~~**Injected Route `getCollection` Empty in Dev Mode**~~ — on Astro 6.x, `getCollection("vault")` returned `[]` under `astro dev` inside routes added with `injectRoute()`, so `@stnd/loader-vault` kept every entry on `globalThis.__vaultInstance` and exported it as a `vault` singleton (added 2026-03-25, `7f0ea3a4a`, for the portfolio app's routes). **Removed 2026-10-07** (package 0.3.0): the bug no longer reproduces on Astro 7.3.6 + `@astrojs/cloudflare` 14.3.4 — `/rss.xml`, an injected route calling `getCollection("articles")`, serves all of its items in dev — and nothing in the repo imported the singleton any more. No changelog explained the fix; only the probe found it. `pnpm test:workarounds:live` keeps probing; if it fails, restore from `7f0ea3a4a`.
- ~~**Prerender Entrypoint Detection Failure**~~ and ~~**Client Build `index.html` Resolution Error**~~ — both were carried by a `stnd-astro-7-workarounds` Vite plugin in `@stnd/core`. **Removed 2026-08-07**: verified obsolete under Astro 7.2.0 + Vite 8.2.1 + adapter 14.2.0 by building each app from a clean `dist` with the plugin deleted and diffing the artifact lists — 39 identical client chunks (`stnd.gd`) and 78 identical prerendered pages (`stnd.build`). Note that neither upstream changelog mentioned the fix; only the empirical test found it.

---

## Where to go next

| Need | Go |
| :--- | :--- |
| A project’s state + its to-dos | that project’s `README.md` · [the project board](#the-project-board) above |
| The framework (`@stnd/*`) + specifications | [packages/README.md](packages/README.md) · The bookshelf ([stnd.build/manual](https://stnd.build/manual)) |
| Philosophy + user guide | The Guide ([guide/](apps/stnd.gd/modules/guide/content/)) |
| The product | [apps/stnd.gd/README.md](apps/stnd.gd/README.md) |
| Repo automation skills | `skills/README.md` |
| The substrate / vault conventions | [vault/README.md](vault/README.md) · [Standard::Vault](https://stnd.build/manual/vault) |
| The human, the story, the *why* | the vault — [Atelier/README.md](vault/Atelier/README.md) (Human Context `[!context]-`, Privacy, [Budget](vault/Atelier/Budget.md), [Carriere](vault/Atelier/Carriere/Carriere.md)) |

> `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` / `.github/copilot-instructions.md` only exist because AI tools auto-load those exact filenames. They point here. One source, zero drift.

---

> *“A well-made tool doesn’t apologize for its purpose. It simply serves it with quiet dignity.”*
