---
title: Utopie - Readme
aliases: []
created: 2026-06-20 13:48
modified: 2026-08-07 22:15
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# Utopie

> **Start here — human or AI.** The one entry point to the monorepo. `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, and `.github/copilot-instructions.md` just point back here. One maman, everyone reads it.

A creative studio monorepo: the **Standard** framework and every project built on it.

**The three pillars live in their projects** — [Vault](vault/README.md) (the files, the source of truth) · [Standard](packages/README.md) (the framework, the norms, and its care dashboard) · [Garden](apps/stnd.gd/README.md) (the publication). Each README opens with its *why*; the published norms are the bookshelf at [stnd.build/manual](https://stnd.build/manual). Project management lives right here, in [the project board](#the-project-board) below.

> The human behind this — who Francis is, the story, the *why* — lives in the **vault**, not the codebase. The repo stays code + docs. For user context and privacy rules, see [Atelier/README.md](vault/Atelier/README.md).

---

# System Instructions

Rules that apply to both humans and agents live here, in the README — the single source of truth. Rules that are purely operational for agents (environment setup, tooling, shell aliases that only the agent needs to know) live in [`.agents/rules/`](.agents/rules/) and are **auto-loaded** by agent frameworks on every session without any extra step.

## Project Conventions (README — human + agent)

- Read the root README of this project from the root of `utopie/`.
- Never forget to read and update the readme in the current working folder.
- Except for the chat, everything MUST be in English. If not, translate.
- **Never hard-wrap lines in any `.md` file.** Write each paragraph as a single continuous line. Only break for headings, list items, code blocks, tables, or intentional new paragraphs (blank line between them). These files are read inside Obsidian where hard line breaks render as `<br>` and break the layout.
- **Sync code and docs in the same change.** When behavior, architecture, commands, or contracts change in code, update the relevant local README, frontmatter metadata (`modified`, audit fields when applicable), and any impacted manual/docs references in the same pass.
- **Components follow one vocabulary.** A `button` is the primary action by default (no `.primary`); its variants are `.accent`, `.outline`, `.ghost`, `.link`, `.destructive`, `.icon` (`.secondary` was renamed `.accent`). Buttons always live in a card's `footer` (or a button group), never loose in a body. A card is `article.card` with an optional `header` (the title; an icon goes outside the heading, sized `width="1cap" height="1cap"`), a plain `div` for the body (explanatory text goes there, never in the header) and an optional `footer` (`.flex-right` / `.flex-left`). No emoji in the interface: use the brand mark or an icon. See [`packages/styles/README.md`](packages/styles/README.md#6-buttons--cards).

## Agent-Only Rules (auto-loaded from `.agents/rules/`)

These files are invisible in normal file browsing (dot folder) but are automatically injected into every agent session. They are linked here so humans can see the complete picture.

- [`.agents/rules/standard.md`](.agents/rules/standard.md) — Auto-loaded environment parameters, workspace map, and non-negotiable agent laws. Syncs with [Dev environment](#dev-environment-this-machine) and the [laws section](#how-we-work--the-team-not-a-ruleset).

> To add a new agent rule: if it’s a **project convention** (architecture, naming, formatting) → add it here in this section. If it’s **environment/tooling** that only the agent needs → append it to [`.agents/rules/standard.md`](.agents/rules/standard.md).

## Agent Skills (declarative tools in `skills/`)

Reusable agent workflows are stored in the top-level [`skills/`](skills/) folder. These are purely declarative, instruction-only markdown files (`SKILL.md`) that guide the agent on how to perform specific tasks (such as formatting notes, cleaning tags, or checking repo health) using native file-editing and IDE tools directly instead of executing external command-line scripts. See [`skills/README.md`](skills/README.md) for the list of available skills and the trigger-matching guidelines.

---

## The Design System Architecture

Standard is **one design system, delivered everywhere.** The framework defines the rules, each app gets an adapter, themes are the personality layer. Four layers, top to bottom:

```yml
Layer 3: User overrides (per-note frontmatter tokens)
    ↑ applies last, always wins
Layer 2: Themes (@stnd/themes — tokens.yaml + theme.scss per theme)
    ↑ authored once, compiled by build pipeline, shipped to every app
Layer 1: Adapter (.stnd-adapter — app-specific DOM mapping)
    ↑ "this app's DOM is weird, here's how Standard maps to it"
Layer 0: Framework (@stnd/styles — the golden ratio, the rules)
    ↑ same compiled CSS everywhere: web, Zed, Obsidian, VS Code
```

**The rule:** design decisions live in Layer 0 (the framework) or Layer 2 (themes). Layer 1 (adapters) contains **only** DOM mapping — translating Standard variables to app-specific selectors and quirks. No colors, no font sizes, no spacing values in the adapter.

**Theme pipeline (one-way):**

```yml
tokens.yaml + theme.scss
    ↓ scripts/build-tokens.mjs
_tokens.generated.scss
    ↓ scripts/build.js + adapters/*
generated/obsidian/*.md  ·  generated/vscode/*.json  ·  generated/zed/*.json  ·  …
    ↓ npm publish (@stnd/themes)
each app consumes its adapter output from the npm package
```

Themes are authored once in `packages/themes/<name>/`, compiled by the multi-target build pipeline, and consumed by every app via the `@stnd/themes` npm package. No reverse sync, no drift.

**Self-documenting class names.** When inspecting the DOM in any Standard-powered app, the body class tells you what layer is active (`.stnd-adapter` in Obsidian, `[data-theme="forest"]` for the theme layer, etc.).

---

## How this place is organized

- **`apps/`** — every project (websites, plugins, native apps, experiments). **Each project’s own `README.md` is its single source of truth** (frontmatter `status`/`maturity` + present / past / future + reference). The list, statuses, and the aggregated to-do board: [the project board](#the-project-board) below.
  - **The Manual (`apps/stnd.build/modules/manual/content/`)** — The bookshelf: the Standard::* norm books plus the technical reference for the `@stnd/*` framework (all packages, CSS tokens, syntax guides, and fatal-error documentation). Published on **stnd.build/manual**.
  - **The Guide (`apps/stnd.gd/modules/guide/content/`)** — Narrative and philosophical documentation that explains the *how* and the *why* of Standard Garden (writing flow, protocols, and philosophy). Published on **standard.garden/docs**.
- **`packages/`** — the `@stnd/*` framework and the umbrella project page for Standard. See [packages/README.md](packages/README.md).
- **`vault/`** — the personal Obsidian vault (symlinked to `~/Documents/Atelier`).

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
- The **four invariants**: beauty is default · friction is the enemy · the file is yours ·
  sustainable by architecture.

**The laws (non-negotiable):**

1. **No backward compatibility** — pre-release; no shims, no legacy aliases. *(Golden Rule.)*
2. DRY — reuse before you write.
3. `.astro` holds no logic.
4. Vertical-slice modules (`@modules/`, never relative climbs).
5. `src/` minimal — app code in `modules/`.
6. `// @agents lock true` needs permission to change.
7. Every fatal error → a doc page on stnd.build.
8. Verify with `pnpm build`; secrets never in `wrangler.toml` (`.dev.vars` local, `wrangler secret put` prod).

---

## The studio’s values — the three respects

1. **Author** — professional typography, automatically. Swiss grid, golden ratio. Your mom’s recipe looks like a cookbook.
2. **Reader** — speed is respect. 10 seconds from thought to URL.
3. **World** — efficient code on the edge is ecological stewardship. 10k users for <$200/mo.

---

## Getting started

```bash
pnpm install
cd apps/stnd.gd && pnpm dev      # the Garden (port 8089)
pnpm --filter stnd-gd test       # Garden tests (Vitest)
pnpm --filter stnd-build test    # stnd.build smoke tests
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
> **It is automated.** `pnpm test:workarounds` (about a second, also run by `pnpm test`) guards what can be checked statically — theme SCSS (#3), the toolchain lockstep (#4), the `STND_SSR_DEPS` switch, and that the "Last re-tested" lines below name the toolchain that is actually installed. `pnpm test:workarounds:live` (minutes) does the measuring: clean builds against [`tests/workarounds/baselines.json`](tests/workarounds/baselines.json), the injected-route probe (#1) and the cold-start burst (#2). **Upgrade Astro or Vite and the fast test fails until the live one has been re-run and these dates updated** — that is deliberate.

### 1. Injected Route `getCollection` Empty in Dev Mode (Astro Loader)
- **Problem**: In Astro 6.x, calling `getCollection("vault")` inside routes injected via `injectRoute()` returned `[]` in development (`astro dev`); production builds were unaffected. Cause: virtual-module hydration in Vite's SSR context for injected routes.
- **Status — not reproducible on the current toolchain.** On Astro 7.3.6 + `@astrojs/cloudflare` 14.3.4, `/rss.xml` (an injected route that calls `getCollection("articles")`) returns all of its items under `astro dev`. No changelog entry says why; only the probe found it, as with the two workarounds retired on 2026-08-07.
- **What is kept, and why**: the vault loader still writes entries to `globalThis.__vaultInstance`, exposed as the `vault` singleton (`vault.entries`, `vault.meta`, `vault.getEntry()` — **not** `getVaultEntries()`, which never existed). It is the documented API of the published `@stnd/loader-vault`, and consumers on older Astro versions may still need it. No code in this repo depends on it any more. Its per-load warning was downgraded to debug level on 2026-10-07 since it was false for this toolchain.
- **Exit**: when the live probe stays green across a few upgrades, drop the singleton's "workaround" framing from the loader README and stnd.build's manual page, and keep it only if it earns its place as an API.
- **Location**: [vault.ts](packages/loader/vault/vault.ts). **Probe**: `tests/workarounds/live.test.mjs` (#1).
- **Last re-tested**: 2026-10-07 (Astro 7.3.6 · Vite 8.3.3 · adapter 14.3.4) — **bug no longer reproduces**.

### 2. Dev Mode SSR Dependency Optimization Crashes (Vite + Cloudflare workerd)
- **Problem**: When loading pages in development using `workerd`, Vite optimizes SSR dependencies dynamically one-by-one. Each optimization run replaces compiled chunks, causing concurrent requests in the browser to crash with `504 Gateway Timeout` or `The file does not exist` (Vite issues [#20867](https://github.com/vitejs/vite/issues/20867) (closed), [#22004](https://github.com/vitejs/vite/issues/22004) (closed) and [#22303](https://github.com/vitejs/vite/issues/22303) (**still open**)).
- **Workaround**: A Vite plugin `ssrDepsPlugin` pre-declares all major dependencies (Svelte, markdown-it, prism, etc.) in `optimizeDeps.include` so they are fully optimized at server startup rather than on the fly. The **framework** half ships from `@stnd/cloudflare` (so every Standard-on-Cloudflare app gets it); each app passes its **own** deps (auth, payments, editor) via `ssrInclude` / `clientInclude`. Since 2026-08-07 the plugin also sets `optimizeDeps.ignoreOutdatedRequests` (Vite 8.2+, [vitejs/vite#21364](https://github.com/vitejs/vite/pull/21364)) as a safety net.
- **Status — the bug is real, and the workaround does not stop it.** Measured on 2026-10-07 with a burst of 14 concurrent requests against a cold `stnd.gd` dev server, 6 cold starts per mode (`STND_SSR_DEPS=full|net-only|off`, see below):

  | Mode | Bursts that answered 5xx on most requests | Cold starts that logged the crash |
  |---|---|---|
  | `off` (plugin does nothing) | 2 / 6 | 6 / 6 |
  | `full` (production: lists + safety net) | 2 / 6 | 6 / 6 |
  | `net-only` (safety net alone) | 2 / 6 | 6 / 6 |

  The failing file is `deps_ssr/kysely-adapter-*.js`: a chunk `better-auth` imports lazily, which the optimizer re-hashes mid-flight. It is an *internal split chunk of an optimized dependency*, not a dependency one can list in `include`, which is why the lists change nothing here (n = 6 per mode — enough to see "no large effect", not to rule out a small one). The user-visible effect is quieter than a 5xx: `AccountMiddleware` catches the error and carries on, so on a cold dev server the first requests silently fail session validation (the user looks signed out) while still answering 200.
- **What to do with it**: nothing is removed — the lists cost nothing and `ignoreOutdatedRequests` is harmless — but do not rely on them to make a cold dev server safe. Candidate next steps, none tried yet: `optimizeDeps.exclude` for `better-auth` on the SSR environment (the error message itself suggests it), or Vite's `experimental.bundledDev` (the real exit, once it and `@cloudflare/vite-plugin` support it).
- **Re-test switch**: `STND_SSR_DEPS=full` (default) · `net-only` (`ignoreOutdatedRequests` only) · `off` (plugin inert). `pnpm test:workarounds:live` runs a **canary** on it: it passes while the crash still reproduces and fails the day it does not — that is the day this entry can move to *Retired*. `LIVE_COMPARE=1 LIVE_RUNS=6 pnpm test:workarounds:live` reproduces the table above.
- **Separate finding**: independently of the workaround, a cold `astro dev` fails to start about one time in four on this machine (`connect EADDRNOTAVAIL 127.0.0.1:<port>` inside workerd's own plumbing, across all three modes). The probe retries it and never counts it as a result. If `pnpm dev` says "Dev server process exited before becoming ready", run it again before suspecting your change.
- **Location**: [packages/cloudflare/ssr-deps.js](packages/cloudflare/ssr-deps.js) (framework deps); the app wires it in its `astro.config.mjs`. **Probe**: [tests/workarounds/lib/dev-probe.mjs](tests/workarounds/lib/dev-probe.mjs).
- **Last re-tested**: 2026-10-07 (Astro 7.3.6 · Vite 8.3.3 · adapter 14.3.4) — **still reproduces; lists not effective**.

### 3. Theme SCSS Must Use Standard CSS Selectors (LightningCSS)
- **Problem**: Theme `.scss` files under `packages/themes/*` are compiled as standard CSS (not Svelte/Astro-scoped CSS). Using framework-specific selectors like `:global(…)` or invalid pseudo-selectors like `:img` triggers LightningCSS warnings during build/minify.
- **Workaround**: In theme SCSS, always use plain selectors (`.dark &`, `img`, etc.). Reserve `:global(…)` only for component-scoped style blocks in Svelte/Astro files.
- **Location**: [packages/themes/documentation/documentation.scss](packages/themes/documentation/documentation.scss), [packages/themes/contrast/contrast.scss](packages/themes/contrast/contrast.scss).
- **Enforced by**: `pnpm test:workarounds` scans every theme `.scss` for `:global(` and `:img`.

### 4. Root `pnpm.overrides` Must Pin the Whole Toolchain Together
- **Problem**: Two distinct silent failures. (a) A stale `vite` override breaks the build — esbuild fails on `Could not resolve "cloudflare:workers"` with no error pointing at the real cause. (b) Packages that declare `astro` as a loose peer (`>=5.0.0`) keep resolving an *older* Astro than the apps, so the tree carries **two Astro copies** — a subtle hazard given Astro's virtual modules and Content Layer singletons.
- **Reason**: The chain is tight and each link enforces the next: `@astrojs/cloudflare` → `@cloudflare/vite-plugin` → `wrangler`. `@cloudflare/vite-plugin` hard-asserts its `wrangler` range at config load (1.51.1: `^4.120.0`; 1.63.0: `^4.148.0`) and refuses to build otherwise.
- **Workaround**: The root `pnpm.overrides` pins `astro`, `vite`, `svelte`, and `@cloudflare/vite-plugin` together, and every `wrangler` declaration is kept in lockstep. This is a maintenance obligation, not a code shim: **when upgrading Astro, move the whole block — adapter, vite-plugin, wrangler, and the peer-dep packages — in one step, then re-verify with a clean `dist`.**
- **Location**: [package.json](package.json) (`pnpm.overrides`).
- **Enforced by**: `pnpm test:workarounds` checks that every exact `astro`/`svelte` pin equals the override, that the lockfile resolves one version of each tool, that the `vite` override floor meets Astro's own requirement, and that every `wrangler` declaration meets `@cloudflare/vite-plugin`'s hard assertion. Current block (2026-10-07): astro 7.3.6, `@astrojs/cloudflare` 14.3.4, `@cloudflare/vite-plugin` 1.63.0 (requires `wrangler ^4.148.0`), vite ^8.3.1, svelte 5.57.2.

### Retired workarounds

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
| The human, the story, the *why* | the vault — [Atelier/README.md](vault/Atelier/README.md) (Human Context & Privacy) |

> `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` / `.github/copilot-instructions.md` only exist because AI tools auto-load those exact filenames. They point here. One source, zero drift.

---

> *“A well-made tool doesn’t apologize for its purpose. It simply serves it with quiet dignity.”*
