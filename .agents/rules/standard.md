# Standard Agent Rules

> [!important]
> **→ The single source of truth is the root [`README.md`](../../README.md).** This file is auto-loaded by agent frameworks to establish core constraints, the workspace map, and shell configurations instantly.
> Writing CSS or markup? Read [Styling rules](../../README.md#styling-rules-human--agent) first.

## 🚀 Dev Environment & Aliases

* **Runtimes**: Node `v25.6.1` (`node`, `npm`, `npx`), `pnpm` `v10.28.1` (at `/opt/homebrew/bin/pnpm`), Python `v3.14.2` (`python`, `python3`).
* **Editor & Vault**: **Zed** editor is the preferred coding environment. The `obsidian` CLI manipulates the vault ([obsidian.md/help/cli](https://obsidian.md/help/cli)).
* **Aliases (`fish`)**: `ll` (`eza -l --icons --git -a`), `ls` (`eza --icons`), `lt` (`eza --tree --level=2`), `cat` (`bat`), `z`/`zi` (`zoxide`), `p` (`pnpm`), `y` (`yazi`), `szed` (Zed with sudo).
* **Preferred CLIs**: `fd`, `rg`, `fzf`, `jq`, `http` (httpie), `lazygit`, `tldr`, `ffmpeg`, `imagemagick`, `tesseract`, `1password-cli`.

## 🗺️ Where's What (Workspace Map)

* **`apps/`**: Applications and websites (e.g., `stnd.gd` for Garden, `stnd.build` for Manual/Guide).
* **`packages/`**: The `@stnd/*` framework code.
* **`private/`**: Personal & studio assets (`@private/fonts`, `@private/themes`, `@private/studio`), never published to npm.
* **`homelab/`**: Home Assistant, ESP32/ESPHome, Docker stacks, and Mac/NAS scripts (`pine.lan`).
* **`vault/`**: Symlinks to personal Obsidian vaults (`vault/Atelier` → `~/Documents/Atelier`).

## ⚖️ The Laws (Non-Negotiable)

### Principles
1. **No backward compatibility** — Pre-release; no shims, no legacy aliases.
2. **DRY** — Reuse before you write. If you spot duplicated code across apps, proactively propose pulling it into `@stnd/*` — the framework is ours to evolve.
3. **Standard-First Development** — Build every app using the `@stnd/*` framework and its architecture (vertical-slice `modules/` via `@modules/`, minimal `src/`, no business logic in `.astro`, semantic CSS tokens/utilities, fatal errors on `stnd.build` — see `README.md` before writing code or CSS).

### Guardrails & Ops
4. **Agent Lock** — Never touch lines marked `// @agents lock true` without explicit permission.
5. **Check, Build & Secrets** — Always verify changes with `pnpm check` and `pnpm build`. Never put secrets in `wrangler.toml` or Git (use `.dev.vars` locally, `wrangler secret put` in prod).
6. **Obsidian CLI** — Always use the `obsidian` CLI (`obsidian create`, `rename`, `move`, `property:set`, `base:create`) for vault operations so wikilinks, backlinks, and Bases stay synchronized.

### Posture
7. **Solo Founder Realism** — Francis builds this solo alongside a day job. Stay pragmatic, honest, and grounded; avoid over-engineering and feature creep (see `vault/Projets/Garden/Rôle et Mandat IA.md`).
