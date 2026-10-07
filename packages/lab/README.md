---
title: "@stnd/lab"
aliases: []
created: 2026-07-05 07:41
modified: 2026-09-16T17:28:43.239Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: sprout
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: kernel
type: package
visibility: public
garden-url: https://standard.garden/@francis/readme
garden-short: https://stnd.gd/wAgx4e
permalink: readme
---

# @[stnd](../README)/lab

Development tools and inspectors for the Standard Ecosystem.

## ELI5

Press Cmd+S (or Ctrl+S) on any Standard site in dev mode and a panel slides open showing every CSS token in play — colors, spacing, type scale — editable live. It’s how you tune a theme by feel instead of guessing values and rebuilding.

**It’s already on** — `@stnd/lab` is a Gold Standard module, so any `@stnd/core` app gets it automatically in dev mode. Nothing to install.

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

### In production: the Studio

The module that injects the Lab everywhere is dev-only, but a page can mount it on purpose. The
Studio (`apps/stnd.build`, `/studio`) does, in production too:

```astro
---
import Lab from "@stnd/lab/Lab.svelte";
---
<Lab client:only="svelte" open pin />
```

| Prop | Default | Effect |
|---|---|---|
| `open` | `false` | Opens the panel when it mounts |
| `pin` | `false` | Keeps it open (it does not close on a click outside or on mouse leave) |

There is one Lab per page. If the dev module has already mounted one, a second instance renders
nothing and asks the first to open or pin itself, so a page can ask for the Lab without caring who
got there first. `window.StandardLab` offers `open()`, `close()`, `toggle()`, `pin()`, `unpin()`
and `refresh()`.

## Shortcuts
- `Cmd/Ctrl + S`: Toggle the Lab panel open/dormant (overrides the browser’s save dialog).
- `Cmd/Ctrl + D`: Same toggle, alternate binding.
- `Shift + Cmd/Ctrl + D`: Toggle debug overlays (`stnd-debug` class + on-page debug info), independent of the panel itself.

## Notes / Observations

- `old.standard.lab.js` (1,545 lines) sits in this package unreferenced by
  anything — looks like the pre-Svelte-5 predecessor to `Lab.svelte`.

## Todo

- [ ] **Confirm `old.standard.lab.js` is dead and delete it** — nothing imports [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
      it; grep found zero references anywhere in the repo.
