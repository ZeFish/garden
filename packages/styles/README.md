---
title: "@stnd/styles"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/styles

The CSS typography framework for the Standard Ecosystem.

## Overview

`@stnd/styles` is a comprehensive design system based on classical typography, the golden ratio, and OKLCH color math. It provides a solid foundation for building beautiful, readable, and consistent user interfaces with zero configuration.

## Features

- **Classical Typography**: Automatically applies 500 years of typographic refinement to standard HTML elements.
- **Golden Ratio Layout**: Major layout blocks and spacing are built on the golden ratio (`1.618`).
- **Typographic Scale**: A harmonious font scale using the silver ratio (`1.414`).
- **OKLCH Color Engine**: Generates complete, harmonious color palettes from a single seed color.
- **Baseline Rhythm**: Every element is aligned to a consistent vertical grid.
- **Prose Layout**: Optimized measure (line length) for maximum readability.
- **Responsive**: Built-in support for various screen sizes, from mobile to ultra-wide.
- **Specialized Modes**: First-class support for Dark Mode, Print styles, and E-Ink displays.

## Design Tokens

Standard uses CSS custom properties (variables) for its design tokens.

### Typography
- `--font-text`: The main body font.
- `--font-interface`: The font for UI elements.
- `--font-monospace`: The font for code and technical data.
- `--size-base`: The base font size.
- `--scale-[1-8]`: Ascending typographic scale.
- `--scale-d[2-5]`: Descending typographic scale (small, micro, nano).

### Spacing
- `--space`: The base spacing unit (aligned to baseline).
- `--space-[2-12]`: Multiples of the base spacing.
- `--space-d[2-8]`: Fractions of the base spacing.

### Colors (OKLCH)
- `--color-accent`: The primary brand color.
- `--color-background`: The page background.
- `--color-foreground`: The primary text color.
- `--color-surface`: Background for cards and panels.
- `--color-border`: Border colors.
- `--color-success`, `--color-warning`, `--color-error`, `--color-info`: Semantic status colors.

## Usage

In your main entry point (e.g., `App.astro` or `index.js`):

```javascript
import "@stnd/styles/standard.scss";
```

Or via the `@stnd/core` Astro integration which injects it automatically.

## Files

- `standard.scss`: The main entry point.
- `_standard-01-token.scss`: Definition of all CSS variables.
- `_standard-02-color.scss`: The OKLCH color engine.
- `_standard-03-typography.scss`: Font faces and scales.
- `_standard-06-prose.scss`: Styles for long-form text content.
- `_standard-11-forms.scss`: Accessible and beautiful form styles.
- `_standard-32-eink.scss`: Optimization for E-Ink displays.


## What's next — open

- [ ] **Audit / régime du framework CSS** — vérifier que tout est encore à notre standard (le premier jet date ; un petit régime est sûrement possible).
