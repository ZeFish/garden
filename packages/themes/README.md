---
title: "@stnd/themes"
aliases: []
created: 2026-07-04 23:28
modified: 2026-11-24T17:36:00.000Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: tree
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: maker
type: package
visibility: public
garden-url: https://standard.garden/@francis/readme
garden-short: https://stnd.gd/Yl18ps
permalink: readme
---

# @[stnd](../README)/themes

Temperaments and design variations for the Standard Ecosystem.

## ELI5

A theme is a personality you can put on a site: colors, fonts, mood. Each one lives in its own folder with a single canonical Markdown note (`<theme-name>.md`, `type: theme`) that holds flat root frontmatter tokens and optional standard CSS blocks — edit that note, run one command, and every format that theme ships in (generated `.scss`, `index.module.js`, Zed/VS Code editor themes, Home Assistant, and Reveal) regenerates from it, while Obsidian consumes `<theme-name>.md` natively. You never hand-edit a generated file.

**Use an existing theme on your site:**

```javascript
// astro.config.mjs
standard({ moduleLoad: ["@stnd/themes/editorial"] });
```

**Make a new theme:** copy an existing `<theme-name>.md` into a new folder, edit the frontmatter tokens and CSS fences, and run `node packages/themes/_scripts/build.js <theme-name>`. See “Creating a Theme” below for the file-over-app recipe.

## Overview

`@stnd/themes` provides a collection of complete design systems, each with its own typographic context, color palette, and emotional register. These themes are built as Standard modules and can be swapped instantly to change the entire look and feel of an application.

## Features

- **Scoped Styling**: Themes use CSS custom properties scoped to a specific element or the entire page.
- **Typographic Context**: Each theme defines its own font pairings, line heights, and spacing rhythms.
- **Color Palettes**: Custom OKLCH color offsets for each temperament.
- **Module-Based**: Themes are easily loaded and managed via the `@stnd/core` integration.

## Available Themes

- **Academic**: Scholarly and traditional.
- **Editorial**: Clean lines and high contrast.
- **Humanist**: Warm type and organic feel.
- **Documentation**: Code clarity and precision.
- **Gallery**: Minimalist with generous white space.
- **E-Ink**: Optimized for e-readers and high-contrast displays.
- **Federal**: 1970s standards manual identity (Helvetica, federal red seed).
- **macOS**: Native macOS system temperament with San Francisco typography and native window aesthetics.
- **And many more**: Pulp, Candy, Blueprint, Forest, Frank, Occult, etc.

## Usage

In your `astro.config.mjs`:

```javascript
import { defineConfig } from "astro/config";
import standard from "@stnd/core";

export default defineConfig({
  integrations: [
    standard({
      moduleLoad: [
        "@stnd/themes/editorial"
      ]
    })
  ]
});
```

To apply a theme to a specific element:

```html
<div data-theme="garden">
  <!-- Content will use the Garden theme -->
</div>
```

## Creating a Theme

To add a new theme to the Standard Ecosystem, create a new directory under `packages/themes/<theme-name>` and follow these steps:

### 1. Structure of a Theme Folder

Every working theme has **one canonical human-authored file** (`<theme-name>.md`), from which the build script generates `<theme-name>.scss`, `index.module.js`, and target configs (`register.js` and `actions.js` are optional extension points not required by standard themes):

```text
packages/themes/<theme-name>/
├── <theme-name>.md          # Canonical file-over-app source (Single Source of Truth)
├── <theme-name>.scss        # Auto-generated SCSS for web apps
├── index.module.js          # Auto-generated module registration & font dependencies
└── generated/               # Auto-generated target configs (homeassistant, reveal, vscode, zed)
```

### 2. File Specification: `<theme-name>.md`

Author metadata (`type: theme`, `theme`, `title`, `fonts`, optional `selector`, optional `scss-imports`), flat root design tokens, and optional standard CSS rules inside fenced code blocks:

```markdown
---
type: theme
theme: reveal
title: Reveal
description: Registers the Reveal theme.
fonts:
  - "@stnd/fonts/din-condensed"
  - "@stnd/fonts/inter"
color-light-background: "#fdfdfc"
color-light-foreground: "#212121"
color-accent: "#d6202c"
font-text: '"Inter", sans-serif'
font-header: '"DIN Condensed", sans-serif'
line-height: "1.2"
---

```css
background: var(--color-background);
h1 {
  font-family: var(--font-header);
  text-transform: uppercase;
}
```
```

- **Flat root tokens**: Every non-metadata YAML key at root is emitted as `--<key>: <value>` inside the theme selector.
- **```` ```css ```` blocks**: Layout overrides and structural rules scoped automatically to the theme selector (`selector` frontmatter or `:root[data-theme="<theme>"], [data-theme="<theme>"]`) in `<theme-name>.scss`, and mapped to `.stnd-adapter[data-stnd-theme="<theme>"]` in Obsidian.
- **```` ```css global ```` blocks**: Top-level rules emitted outside the theme selector (such as `@font-face` or `@media` queries).

After creating or updating `<theme-name>.md`, run the theme compiler from `packages/themes/`:

```bash
node _scripts/build.js <theme-name>
```

Running this script performs two operations automatically:
1. **Regenerates `<theme-name>.scss` and `index.module.js`**: Emits the full SCSS (with an `AUTO-GENERATED` header banner) and module manifest linking declared `fonts` dependencies.
2. **Multi-target export**: Writes cross-platform theme artifacts into `<theme-name>/generated/` (VS Code theme, Zed theme, Reveal Swift, and Home Assistant YAML). Obsidian reads `<theme-name>.md` directly without a separate generated adapter.

#### `register.js` *(optional — not yet used by any shipped theme)*
Exposes metadata used by the editor/UI theme dropdowns.

```javascript
export default () => ({
  id: "<theme-name>",
  name: "<Label>",
  description: "<Short description of the theme's mood>",
});
```

#### `actions.js` *(optional — not yet used by any shipped theme)*
Registers a command palette action to apply and persist the theme (e.g. trigger `::theme-<theme-name>`).

```javascript
import Log from "@stnd/log";
import { saveVisitorPreferences } from "../../garden/Visitor";

const log = Log({ scope: "CompassTheme<Label>" });

export default [{
  trigger: "::theme-<theme-name>",
  meta: {
    title: "<Label> Theme",
    desc: "<Description>",
    icon: "palette",
  },
  action: async () => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", "<theme-name>");
    }
    await saveVisitorPreferences({ theme: "<theme-name>" });
    window.toast("Theme applied", "success");
  },
}];
```

### 3. Registering the Theme in the Ecosystem

To make the theme available in the loader and workspace, you **must** add it to the `dependencies` list of the central themes module in [packages/modules/themes/index.module.js](../modules/themes/index.module.js):

```javascript
  dependencies: [
    ...
    "@stnd/themes/<theme-name>",
  ]
```

## Source of truth & the build pipeline

**`<theme>/<theme>.md` (`type: theme`) is the ONE canonical source of every theme.** `packages/themes/_scripts/build.js` generates `<theme>.scss`, `index.module.js`, and multi-target artifacts from it. Web apps consume `<theme>.scss` via `@stnd/themes`, **Obsidian (`apps/obsidian-standard-garden`)** compiles Core `.md` themes directly into `themes.generated.js` at build time and compiles vault `type: theme` notes natively at runtime, and `node scripts/sync-vault-assets.mjs` copies `private/themes/*/<name>.md` directly into `Atelier/Kernel/Themes/`. Edit `<theme>.md`, never a generated file.

### The `_scripts/build.js` pipeline — multi-target theme codegen

`packages/themes/_scripts/build.js` compiles every `<theme>/<theme>.md` into both web SCSS and **non-web** target formats via a modular adapter-per-target system across `packages/themes/` and `private/themes/`. Every generated `.scss`, `index.module.js`, and file under `generated/` is overwritten on the next run — never hand-edit generated outputs.

```bash
node packages/themes/_scripts/build.js            # every theme, every adapter
node packages/themes/_scripts/build.js reveal      # just one theme (all its adapters)
```

For each theme, this writes into `<theme>/generated/<adapter-name>/`:

| Adapter | Output | Consumer |
|---|---|---|
| `reveal` | `Theme.swift` (`Palette`/`Typo`/`Rhythm`) | `apps/reveal` — see below |
| `zed` | a Zed editor theme JSON | Zed’s theme picker |
| `vscode` | a VS Code theme extension | VS Code’s theme picker |
| `homeassistant` | a Home Assistant theme YAML | Home Assistant |

Adding a target = adding one file to `_scripts/adapters/<name>.js` exporting a `build(config, options)` function — `build.js` discovers and runs every adapter against every theme automatically, no registration step.

#### Native App Integration (`apps/reveal`)

- **Symlinked Swift output**: `apps/reveal/Sources/Reveal/Theme.swift` is a symlink to `packages/themes/reveal/generated/reveal/Theme.swift`, so `swift build` compiles straight through the generated output. Tune Reveal's palette in `private/themes/reveal/reveal.md` or `packages/themes/` and re-run `node packages/themes/_scripts/build.js` — never edit `Theme.swift` by hand.
- **Scheme-agnostic token fallback**: Tokens like `color-accent` can be defined as a single scheme-agnostic value (e.g. Reveal's Leica-red accent in both light and dark modes) or split into `color-light-*` / `color-dark-*`. The compiler falls back to the unprefixed key whenever a scheme-specific key is omitted.
- **App-specific surface tokens**: Reveal-specific tokens (`color-{light,dark}-elevated`, `color-{light,dark}-photoFrame`) are read directly from frontmatter when present, and automatically approximated from the background for themes that omit them.

After editing a Core theme's `.md` file, rebuild the Obsidian plugin to package the updated themes:

```bash
pnpm --filter standard-garden build
```

### Daily Workflow

Edit only `<name>.md` (`packages/themes/<name>/<name>.md` for Core themes, `private/themes/<name>/<name>.md` for Atelier themes) — never hand-edit `<name>.scss`, `index.module.js`, or `generated/*`.

- **During `pnpm dev` on any Standard Astro app**: `@stnd/core` automatically watches every loaded `<name>.md` file, rebuilds stale themes on startup, recompiles on save (triggering live CSS HMR), and syncs edited Atelier themes directly into `Atelier/Kernel/Themes/`. No separate theme watcher terminal is needed.
- **Standalone / manual commands**:

```bash
# 1. Compile themes manually (one, all, or standalone watch)
node packages/themes/_scripts/build.js <theme-name>
pnpm --filter @stnd/themes build:themes
node packages/themes/_scripts/watch.js

# 2. Propagate to Obsidian & Reveal
pnpm sync:vault                                        # Full sync of Atelier fonts & themes -> Atelier/Kernel/
pnpm --filter standard-garden build                    # Core themes -> Obsidian plugin bundle + reload
node apps/reveal/scripts/generate-garden-themes.mjs    # Refresh Reveal's theme picker

# 3. Verify WCAG contrast, surface ladder, and redundant token checks (or run `pnpm build` for everything)
pnpm test:styles
```

To prototype a theme directly inside Obsidian without touching the repo, create any note in your vault with `type: theme` and flat root tokens in its frontmatter — `standard-garden` discovers and compiles it natively on the fly.

## Notes / Observations

- `federal` (stnd.build's own 1970s-standards-manual identity) demonstrates the base engine's `--color-red/yellow/green` derivation: the theme sets only `foreground`/`background`/`accent`/`border`/`surface`/`subtle`/`muted` in frontmatter, and `@stnd/styles` derives the semantic states from the foreground's hue — no need to hand-write `oklch(from ...)` formulas per theme.

## Todo

- [ ] **Themes product decision (to discuss)** — Francis creates a lot of them (10+), and loves doing so. Do we let users create their own (feature)? Do we ship all themes but only document ~6 of them? How do we manage curation vs. infinity? [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
- [ ] **Terminology** — Keep *“theme”* (like the frontmatter `theme:`) rather than *“temperament”*. Align the documentation once confirmed. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
- [ ] **Theme creation/editing UX** (the next fun project) — a visual tool to author/tweak `<theme>.md` frontmatter tokens live instead of hand-editing YAML, directly in Obsidian or `@stnd/workshop`’s live token inspector. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
