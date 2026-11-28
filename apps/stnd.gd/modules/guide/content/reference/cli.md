---
title: "CLI & Offline HTML"
aliases: []
created: 2026-06-20 14:03
modified: 2026-11-28 01:15
description: "Build standalone offline HTML notes and complete Standard Gardens directly from the terminal with no web server."
mode: read
permalink: "reference/cli"
publish: true
tags: []
theme: 
type: note
visibility: public
order: 50
---

# CLI & Offline HTML

The `garden` and `stnd` CLI (`@stnd/cli`) lets you compile any local Markdown file or folder into self-contained, book-typeset HTML **completely offline** — no Astro build, no web server, and no runtime dependencies.

## Installation

```bash
# Install globally or from the monorepo
npm install -g @stnd/cli

# Or link locally inside utopie:
cd packages/cli && pnpm link --global
```

## Build Offline HTML (`garden` / `stnd press`)

Powered directly by `@stnd/press`, `@stnd/styles`, and `@stnd/themes`, `garden` compiles your Markdown and embeds your chosen temperament (`editorial`, `documentation`, `humanist`, `forest`, etc.) plus per-note frontmatter overrides (`reading-width`, `stnd_*`, etc.).

### Single Note (`.md` → standalone `.html`)

```bash
garden note.md
garden essay.md --theme editorial -o essay.html
```

Produces a single self-contained `.html` file (CSS and theme variables inlined) you can double-click locally, attach to an email, or host anywhere.

### Full Folder / Vault (`dir` → offline HTML site)

```bash
garden ./notes -o ./dist
garden ./docs --theme documentation --mode manual -o ./site
stnd press ./vault --strict --inline -o ./export
```

Directory builds generate `index.html` (with an instant offline search filter), per-page `.html` files with relative links that work over `file://`, `search-index.json`, and copy local images and PDFs automatically.

| Flag | Purpose |
| :--- | :--- |
| `-o, --out <path>` | Output `.html` file or directory (default: `./dist`) |
| `-t, --theme <name\|path>` | Built-in theme from `@stnd/themes` or path to a custom theme `.md` file |
| `--title <string>` | Site title for directory builds |
| `--mode <auto\|manual\|garden>` | Layout mode: flat garden index (`garden`) or sidebar chapters (`manual`) |
| `--strict` | Only compile pages with `publish: true` in frontmatter |
| `--inline` | Inline CSS inside every page instead of linking `assets/standard.css` |
| `--no-search` | Skip generating `search-index.json` |
| `--config <path>` | Load chapters/title/theme from a `manual.json` file |

## Export Directly From Standard Garden

You can also generate the exact same portable HTML straight from any live garden without touching the terminal:

- **Single note HTML:** append `.html` or `/html` to any note URL (or run `::export-html` in the [command palette](/guide/reference/command-palette)).
- **Full garden offline website (ZIP):** run `::export-garden-html` in the command palette (or hit `/api/export/garden-html` while signed in) to download a ZIP containing `index.html`, every note page, `assets/`, and `search-index.json`.

## Project Scaffolding (`stnd`)

When you want a full Astro + Cloudflare Workers application instead of static HTML:

```bash
stnd new my-garden                   # Scaffold a new project (garden, landing, blog, photo)
stnd module my-feature               # Add a vertical-slice module inside modules/
stnd check                           # Audit markup and CSS tokens against Standard rules
```

## See Also

- [Frontmatter Schema Reference](/guide/style/frontmatter) - Complete guide to note metadata and token overrides
- [Themes](/guide/style/themes) - Available classical temperaments
- [Command Palette](/guide/reference/command-palette) - Keyboard shortcuts and `::export-html` / `::export-garden-html`
- [API Documentation](/guide/reference/api) - REST API reference
