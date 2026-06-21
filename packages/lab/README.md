---
title: "@stnd/lab"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/lab

Development tools and inspectors for the Standard Ecosystem.

## Overview

`@stnd/lab` provides a set of tools designed to help developers inspect, debug, and refine their applications during development. Its primary component is the `Lab` inspector, which allows for real-time adjustments of design tokens and themes.

## Key Components

- `Lab.svelte`: A comprehensive on-page inspector for CSS tokens, themes, and layouts.

## Features

- **Token Inspector**: View and edit all active CSS custom properties in real-time.
- **Theme Switcher**: Instantly preview different themes from `@stnd/themes`.
- **Responsive Previews**: Toggle various viewport sizes and orientations.
- **Grid & Rhythm Overlays**: Visualize the baseline grid and golden ratio layout blocks.
- **Color Explorer**: Inspect OKLCH color palettes and contrast ratios.

## Usage

The `Lab` component is typically injected automatically by the `@stnd/core` integration when in development mode. To include it manually:

```svelte
<script>
  import { Lab } from "@stnd/lab";
</script>

{#if import.meta.env.DEV}
  <Lab />
{/if}
```

## Shortcuts
- `Ctrl + Shift + L`: Toggle the Lab inspector (default).
