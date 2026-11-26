---
type: theme
theme: calm
title: Calm
description: A low-stimulus theme designed for neurodivergent learners, utilizing muted colors, soft rounded corners, and reduced contrast.
fonts:
  - "@stnd/fonts/quicksand"
  - "@stnd/fonts/lexend"
created: 2026-07-24 09:35
modified: 2026-11-24 07:12
tags:
  - design
maturity: tree
mode: read
publish: false
visibility: private
color-light-background: "#eeebe5"
color-light-foreground: "#4a4743"
color-dark-background: "#1e1d1b"
color-dark-foreground: "#cdcac4"
color-light-accent: "#6f8c7e"
color-light-border: transparent
color-light-subtle: color-mix(in srgb, var(--color-foreground) 4%, transparent)
font-text: "\"Quicksand\", sans-serif"
font-header: "\"Quicksand\", sans-serif"
font-header-weight: "600"
optical-ratio: "1.333"
radius-base: 16px
radius-md: 24px
radius-lg: 32px
ratio: "1.25"
density: "1.5"
reading-width: 40rem
---

# Calm

A low-stimulus theme designed for neurodivergent learners, utilizing muted colors, soft rounded corners, and reduced contrast.

![[Sample content]]

```css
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
```
