---
title: "@stnd/themes"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/themes

Temperaments and design variations for the Standard Ecosystem.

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
- **Technical**: Code clarity and precision.
- **Gallery**: Minimalist with generous white space.
- **E-Ink**: Optimized for e-readers and high-contrast displays.
- **And many more**: Baroque, Blueprint, Forest, Frank, Occult, etc.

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
Themes are defined by an `index.module.js` and a `.scss` file that sets the required design tokens.

## Source of truth & the sync chantier

**`<theme>/tokens.yaml` is the ONE source of token values.** `tools/build-tokens.mjs`
regenerates each `_tokens.generated.scss` from it. Both consumers are downstream:
the **web** uses `@stnd/themes` directly, and the **Obsidian plugin** bundles
`themes.generated.js` (built from these same `_tokens.generated.scss` by
`apps/stnd-obsidian/build.js`). Edit `tokens.yaml`, never a `.generated.scss`.

⚠️ **Known drift (not yet resolved).** Francis hand-maintains richer theme CSS in
his Obsidian vault at `Kernel/Themes/*` (fallback font stacks, `&.theme-dark`
swaps, Obsidian selectors). The plugin's `theme:` applies the bundled tokens
(synced) **then layers that vault snippet on top**, which _redeclares_ some tokens
with different values (e.g. paper `--font-header: "Futura Now"` here vs
`"Monosten","Gorton Perfected","Futura Now Var"` in the vault) → the same theme
renders differently web vs Obsidian. The theme→vault pipeline was sketched but
never wired (`scripts/sync-vault.js` syncs fonts, has a commented `VAULT_THEMES_DIR`
+ a "not yet implemented" TODO).

**Plan:** (1) enrich `tokens.yaml` to capture the vault's richness — the real
"which to keep"; (2) build the generator so `tokens.yaml` → `Kernel/Themes/*`;
(3) vault snippets then hold ONLY Obsidian-specific CSS, never redeclaring tokens.
See the `profile-note-and-theme-sync` memory for the full map.


## What's next — open

- [ ] **Les thèmes — décision produit (à jaser).** Francis en crée plein (10+), il adore ça. Laisse-t-on les users créer les leurs (feature)? Ship-on tous les thèmes mais on n'en documente que ~6? Comment on gère la curation vs l'infini?
- [ ] **Terminologie** : garder « theme » (comme le frontmatter `theme:`) plutôt que « temperament ». Aligner la doc une fois confirmé.
