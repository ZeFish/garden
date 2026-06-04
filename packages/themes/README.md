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
