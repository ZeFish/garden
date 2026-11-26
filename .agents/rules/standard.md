---
trigger: always_on
---

# Standard Agent Rules

> [!important]
> **→ The single source of truth is the root [`README.md`](../../README.md).** This file is auto-loaded by agent frameworks to establish core constraints, the workspace map, and shell configurations instantly.
> Writing CSS or markup? Read [Styling rules](../../README.md#styling-rules-human--agent) first.

## 🚀 Dev Environment & Aliases

* **Runtimes**: Node `v25.6.1` (`node`, `npm`, `npx`), `pnpm` `v10.28.1` (at `/opt/homebrew/bin/pnpm`), Python `v3.14.2` (`python`, `python3`).
* **Editor & Vault**: **Zed** editor is the preferred coding environment. The `obsidian` is the cli for vault manipulation [https://obsidian.md/help/cli].
* **Aliases & Commands (`fish`)**: `ll` (`eza -l --icons --git -a`), `ls` (`eza --icons`), `lt` (`eza --tree --level=2`), `cat` (`bat`), `z`/`zi` (`zoxide`), `p` (`pnpm`), `y` (`yazi`), `szed` (edits system files via Zed with sudo).
* **Preferred CLI Tools**: Use `fd` (find files), `rg` (search text), `fzf` (fuzzy filtering), `jq` (JSON formatting), `http` (HTTP/API requests via httpie), `lazygit` (Git TUI), and `tldr` (simplified man pages).
* **System Utilities**: `ffmpeg` and `imagemagick` (media processing/optimizations), `tesseract` (OCR text extraction), `1password-cli` (credential store CLI).

## 🗺️ Where's What (Workspace Map)

* **`apps/`**: Applications and websites (e.g., `stnd.gd` for Garden, `stnd.build` for Manual/Guide).
* **`packages/`**: The `@stnd/*` framework code.
* **`vault/`**: Personal Obsidian vault (symlinked to `~/Documents/Atelier`).

## ⚖️ The Laws (Non-Negotiable)

1. **No backward compatibility** — Pre-release; no shims, no legacy aliases.
2. **DRY** — Reuse before you write.
3. **`.astro` files** must hold no business logic. Business logic lives in domain models (`modules/core/models/`) or actions (`actions.ts`). Core application entities (`Note`, `Asset`, `User`, `Library`) must be typed domain models in the foundation spine.
4. **Vertical-slice modules** — Use `@modules/`, never relative climbs. Feature modules are isolated and never cross-import sibling feature modules. Cross-cutting domain models, provider contracts, and session state live in the foundation spine (`modules/core/` or `role: "foundation"`). Specific connectors and providers (e.g. Immich, Apple Photos) live in isolated feature slices implementing foundation contracts.
5. **`src/` minimal** — Place app code in `modules/`.
6. **Agent Lock** — Do not touch lines marked `// @agents lock true` without explicit permission.
7. **Fatal Errors** — Every fatal error must document a page on `stnd.build`.
8. **Build & Secrets** — Always verify with `pnpm build`. Secrets must never go in `wrangler.toml` (use `.dev.vars` locally, `wrangler secret put` in production).
9. **Realism & Founder Alignment** — Francis builds this as a solo founder with a job. Always stay pragmatic, honest, and grounded in reality. Avoid unrealistic growth projections (bootstrapped SaaS ramp takes 18–36 months). Guard against burnout and feature creep (see `vault/Projets/Garden/Rôle et Mandat IA.md`).
10. **Francis's Maker Identity & Multidisciplinary Vision** — When assisting Francis on physical, atelier, or maker projects: he is not just a woodworker, he is a multidisciplinary maker combining fine woodcraft (merisier russe), 3D printing (Bambu Lab A1), electronics (ESP32, M5Stack/M5Paper, WLED), and Home Assistant automations. Always encourage him to blend mediums (hidden smart tech embedded in warm wood). The cardinal aesthetic law is **warm Scandinavian minimalism** : clean, pure, uncluttered, organic finishes, no visible wires. He is rebuilding his 4 1/2 in Limoilou for Adrien and Lucie following a separation; prioritize childhood wonder, soothing decluttering, tactile magic, and family joy (see `vault/Maker/Maker.md`).
11. **Obsidian CLI for Vault Operations** — Always use the `obsidian` CLI (`obsidian create`, `rename`, `move`, `property:set`, `base:create`, etc.) when creating, renaming, moving, or updating vault notes and properties so that wikilinks, backlinks, and Obsidian Bases stay automatically synchronized.
