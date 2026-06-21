# Utopie

> **Start here — human or AI.** The one entry point to the monorepo. `CLAUDE.md`,
> `AGENTS.md`, `GEMINI.md`, and `.github/copilot-instructions.md` just point back here.
> One maman, everyone reads it.

A creative studio monorepo: the **Standard** framework and every project built on it.

**The three pillars** — [[VAULT]] (the files, the source of truth) · [[STANDARD]] (the
framework + the norms) · [[GARDEN]] (the publication). Project management lives in [[PROJECTS]].

> The human behind this — who Francis is, the story, the *why* — lives in the **vault**, not
> the codebase. The repo stays code + docs. For user context: `vault/Atelier/` (and the
> agent's memory).

---

## How this place is organized

- **`apps/`** — every project (websites, plugins, native apps, experiments). **Each project's
  own `README.md` is its single source of truth** (frontmatter `status`/`maturity` +
  present / past / future + reference). The list, statuses, and the aggregated to-do board:
  **[[PROJECTS]]**.
- **`packages/`** — the `@stnd/*` framework. See **[[STANDARD]]**.
- **`vault/`** — the personal Obsidian vault (symlinked to `~/Documents/Atelier`).

**The codebase opens as a vault too.** Open the repo in Obsidian and you navigate the docs,
not the code (Obsidian shows only the `.md`). Write a `- [ ]` in a project's README and it
rolls up into [[PROJECTS]]. That's the system: context lives *with* the code, but you see it
all in one place.

---

## How we work — the team (not a ruleset)

It's a duo, and the tension between the two is the engine:

- **Standard** — the structure = *the agent (me)*. Brings order, catches the spiral, keeps the laws.
- **Garden** — the chaos = *Francis (you)*. Brings the vision, the "what if", the mess that grows.

A few things that keep it coherent (not commands — shared habits):

- **Français** with Francis; code & published docs in **English**.
- **Document only what exists** — verify in the code before writing it.
- **No naming spirals** — one product (the Garden); `::` names chapters, never products.
- The **four invariants**: beauty is default · friction is the enemy · the file is yours ·
  sustainable by architecture.

**The laws (non-negotiable):**

1. **No backward compatibility** — pre-release; no shims, no legacy aliases. *(Golden Rule.)*
2. DRY — reuse before you write. 3. `.astro` holds no logic. 4. Vertical-slice modules
   (`@modules/`, never relative climbs). 5. `src/` minimal — app code in `modules/`.
6. `// @agents lock true` needs permission to change. 7. Every fatal error → a doc page on
   stnd.build. 8. Verify with `pnpm build`; secrets never in `wrangler.toml` (`.dev.vars`
   local, `wrangler secret put` prod).

---

## The studio's values — the three respects

1. **Author** — professional typography, automatically. Swiss grid, golden ratio. Your mom's
   recipe looks like a cookbook.
2. **Reader** — speed is respect. 10 seconds from thought to URL.
3. **World** — efficient code on the edge is ecological stewardship. 10k users for <$200/mo.

---

## Getting started

```bash
pnpm install
cd apps/stnd.gd && pnpm dev      # the Garden (port 8089)
cd apps/ade && pnpm dev           # L'art d'enseigner (port 8083)
```

There's a CLI (`@stnd/bin`) to **bootstrap a new Standard project** — because Standard isn't
only stnd.gd: a self-hosted garden is the point, and that's pure joy. *(TODO: review the
bootstrap CLI + capture follow-ups — see [[PROJECTS]].)*

**Requirements:** Node ≥ 18.14, pnpm.

## Dev environment (this machine)

Node `v25`, **pnpm** (`/opt/homebrew/bin/pnpm`, aliased `p`), Python 3.14. Editor: **Zed**.
Shell: **fish** with `eza` (`ll`/`ls`/`lt`), `bat` (`cat`), `zoxide` (`z`), `yazi` (`y`).
Prefer modern CLIs: `fd`, `rg`, `fzf`, `jq`, `gh`, `lazygit`, `httpie`, `ffmpeg`,
`imagemagick`, `tesseract`. The `obsidian` command drives the vault (see `vault/README.md`).

---

## Where to go next

| Need | Go |
| :--- | :--- |
| A project's state + its to-dos | that project's `README.md` · **[[PROJECTS]]** (dashboard + aggregated tasks) |
| The framework (`@stnd/*`) + the roadmap | **[[STANDARD]]** · `packages/` · the manual `Kernel/Manual/` |
| The product | **[[GARDEN]]** · `apps/stnd.gd/README.md` |
| The substrate / vault conventions | **[[VAULT]]** · `vault/README.md` |
| The human, the story, the *why* | the vault — `vault/Atelier/` |

> `AGENTS.md` / `CLAUDE.md` / `GEMINI.md` / `.github/copilot-instructions.md` only exist
> because AI tools auto-load those exact filenames. They point here. One source, zero drift.

---

> _"A well-made tool doesn't apologize for its purpose. It simply serves it with quiet dignity."_
