---
aliases: []
created: 2026-07-24 09:35
modified: 2026-11-03 15:19
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: calm
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="calm"] {
    /* ─── Design tokens (Calm (Anti-Overload)) ───────────────────────────── */
    --color-light-background: #eeebe5;
    --color-light-foreground: #4a4743;
    --color-dark-background: #1e1d1b;
    --color-dark-foreground: #cdcac4;
    --color-light-accent: #6f8c7e;
    --color-light-border: transparent;
    --color-light-subtle: color-mix(in srgb, var(--color-foreground) 4%, transparent);
    --font-text: "Quicksand", sans-serif;
    --font-header: "Quicksand", sans-serif;
    --font-header-weight: 600;
    --optical-ratio: 1.333;
    --radius-base: 16px;
    --radius-md: 24px;
    --radius-lg: 32px;
    --ratio: 1.25;
    --density: 1.5;
    --reading-width: 40rem;
}

body.stnd-adapter[data-stnd-theme="calm"] {
/* ─── Custom rules for Calme (Anti-Surcharge) ───────────────────────────── */
/* Soft, earthy, desaturated pastel tokens to reduce visual fatigue */
  /* Soft taupe/sand */
  /* Warm, low-contrast dark gray */
  /* Soft warm dark */
  /* Muted light gray */
  /* Desaturated sage green */
  /* Remove harsh lines */

  /* Soft, rounded typography */
  /* Avoid aggressive boldness */
  /* Softer scale increment limit */

  /* Override structural tokens */

  /* Universal overstimulation reducers */
  * {
    /* Globally soften transitions and shadows */
    box-shadow: none !important;
    transition-duration: 0.8s !important;
    /* Make what little animation exists feel relaxed, or just slow it */
  }

  button,
  .module-card,
  a {
    /* No sharp borders, rely purely on soft surface backgrounds */
    border: none !important;
  }

  /* Specific softening for cards */
  .module-card {
    background: var(--color-subtle) !important;
  }
}
```
