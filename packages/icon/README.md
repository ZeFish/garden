---
title: "@stnd/icon"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/icon

Unified icon system for the Standard Ecosystem.

## Overview

`@stnd/icon` provides a consistent API for using icons across different frameworks (Astro and Svelte) and libraries (Phosphor, MingCute). It supports static SVG inlining, local file serving, and animated Lottie icons.

## Key Components

- `Icon.astro`: Build-time SSR icon component. Inlines SVGs for zero client-side JS.
- `Icon.svelte`: Runtime icon component. Serves SVGs as static files.
- `Lottie.astro` / `Lottie.svelte`: Components for rendering animated Lottie icons.

## Features

- **Multi-Library**: Native support for Phosphor (`ph:`) and MingCute (`mingcute:`).
- **Short Tokens**: Use aliases like `search` instead of `ph:magnifying-glass`.
- **Zero Config**: Icons are bundled and resolved automatically.
- **Resolution Order**:
  1. Local SVG file (instantly available).
  2. Installed iconify package.
  3. Iconify API (last resort fetch at build time).

## Usage

### In Astro
```astro
---
import Icon from "@stnd/icon/Icon.astro";
---
<Icon icon="ph:house" />
<Icon icon="search" /> <!-- alias -->
```

### In Svelte
```svelte
<script>
  import Icon from "@stnd/icon/Icon.svelte";
</script>
<Icon icon="ph:rocket" width="2em" />
```

## Tokens
Commonly used icons have short aliases defined in `tokens.js`. You can extend this mapping in your module configuration.
- `search` → `ph:magnifying-glass`
- `settings` → `ph:gear`
- `home` → `ph:house`
- `plant` → `ph:plant`


## What's next — open

- [ ] Finir le système d'icônes (WIP).
