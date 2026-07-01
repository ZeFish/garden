---
aliases: []
created: 2026-06-30 22:21
modified: 2026-06-30 22:21
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: documentation
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: hsla(50, 25%, 96%, 1);
    --color-light-foreground: hsl(220, 13%, 34%);
    --color-light-accent: hsl(220, 92%, 42%);
    --color-light-border: hsl(220, 13%, 80%);
    --color-light-surface: hsla(50, 25%, 94%, 1);
    --color-light-surface-low: hsla(50, 25%, 92%, 1);
    --color-light-subtle: hsl(220, 13%, 50%);
    --color-light-muted: hsl(220, 13%, 70%);
    --color-dark-background: hsl(220, 13%, 7.5%);
    --color-dark-foreground: hsl(220, 14%, 70%);
    --color-dark-accent: hsl(220, 92%, 80%);
    --color-dark-border: hsl(220, 13%, 20%);
    --color-dark-surface: hsl(220, 13%, 6.5%);
    --color-dark-surface-low: hsl(220, 13%, 5%);
    --color-dark-subtle: hsl(220, 14%, 50%);
    --color-dark-muted: hsl(220, 13%, 30%);

    /* ─── Custom rules for Documentation ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: hsla(50, 25%, 96%, 1);
    --color-light-foreground: hsl(220, 13%, 34%);
    --color-light-accent: hsl(220, 92%, 42%);
    --color-light-border: hsl(220, 13%, 80%);
    --color-light-surface: hsla(50, 25%, 94%, 1);
    --color-light-surface-low: hsla(50, 25%, 92%, 1);
    --color-light-subtle: hsl(220, 13%, 50%);
    --color-light-muted: hsl(220, 13%, 70%);
    --color-dark-background: hsl(220, 13%, 7.5%);
    --color-dark-foreground: hsl(220, 14%, 70%);
    --color-dark-accent: hsl(220, 92%, 80%);
    --color-dark-border: hsl(220, 13%, 20%);
    --color-dark-surface: hsl(220, 13%, 6.5%);
    --color-dark-surface-low: hsl(220, 13%, 5%);
    --color-dark-subtle: hsl(220, 14%, 50%);
    --color-dark-muted: hsl(220, 13%, 30%);

    /* ─── Custom rules for Documentation ───────────────────────────── */
    /* 🎨 Color Tokens - Variants */

      /* 🎭 Active Mapping (Light Mode Default) */

      /* 🌙 Active Mapping (Dark Mode) */
      &[data-mode="dark"],
      :global(.dark) & {
        --color-background: var(--color-dark-background);
        --color-foreground: var(--color-dark-foreground);
        --color-accent: var(--color-dark-accent);
        --color-border: var(--color-dark-border);
        --color-surface: var(--color-dark-surface);
        --color-surface-low: var(--color-dark-surface-low);
        --color-subtle: var(--color-dark-subtle);
        --color-muted: var(--color-dark-muted);
      }

      .doc-card {
        margin-top: 0px !important;
      }
}
```
