---
type: theme
theme: eink
title: E-Ink
description: A high-contrast, paper-like theme optimized for readability.
selector: |-
  :root[data-theme="eink"],
  [data-theme="eink"],
  .standard-eink
created: 2026-03-12 00:00
modified: 2026-11-24 07:12
tags:
  - design
maturity: tree
mode: read
publish: false
visibility: private
color-light-background: "#ffffff"
color-light-foreground: "#000000"
color-dark-background: "#ffffff"
color-dark-foreground: "#000000"
color-background: "#ffffff"
color-foreground: "#000000"
color-accent: "#000000"
color-link: "#000000"
color-header: "#000000"
color-muted: "#000000"
color-subtle: "#000000"
color-border: "#000000"
color-surface: "#ffffff"
shadow: none
filter-blur: none
border: var(--stroke-width) solid black
---

# E-Ink

A high-contrast, paper-like theme optimized for readability.

![[Sample content]]

```css
/* Force absolute contrast — beats forced-scheme overrides (.theme-dark / [data-color-mode]) */
--color-background: white !important;
--color-foreground: black !important;
--color-accent: black !important;
--color-link: black !important;
--color-header: black !important;
--color-muted: black !important;
--color-subtle: black !important;
--color-border: black !important;
--color-surface: white !important;
--shadow: none !important;
--filter-blur: none !important;
--border: var(--stroke-width) solid black !important;

/* Kill all motion - animations cause ghosting */
*,
*::before,
*::after {
  transition: none !important;
  animation: none !important;
  scroll-behavior: auto !important;
}

/* Replace Shadows with Borders (shadows look like dirty smudges on e-ink) */
.card,
.button,
button,
a.btn,
input,
textarea,
select,
pre,
blockquote,
aside,
.callout,
img:not([src*=".svg"]) {
  box-shadow: none !important;
  border: var(--stroke-width) solid black !important;
}

/* Thicken Typography — anti-aliasing can make thin fonts disappear on e-ink */
body {
  -webkit-font-smoothing: none;
  -moz-osx-font-smoothing: grayscale;
}

h1, h2, h3, h4, h5, h6 {
  font-weight: 900 !important;
  color: black !important;
}

p, li, td, th, dt, dd {
  color: black !important;
  font-weight: 400 !important;
}

strong, b {
  font-weight: 900 !important;
}

/* High-contrast grayscale images (exclude SVGs) */
img:not([src*=".svg"]) {
  filter: grayscale(100%) contrast(120%) !important;
}

/* Remove Gradients and Complex Backgrounds */
* {
  background-image: none !important;
}

/* Simplify Links */
a {
  color: black !important;
  text-decoration: underline !important;
  text-decoration-thickness: var(--stroke-width) !important;
}

/* High Contrast for Interactive Elements */
button,
a.btn,
input,
textarea,
select {
  background: white !important;
  color: black !important;
  border: var(--stroke-width) solid black !important;
}

button:hover,
a.btn:hover {
  background: black !important;
  color: white !important;
}

/* Code Blocks */
code,
pre,
pre code {
  background: white !important;
  color: black !important;
  border: var(--stroke-width) solid black !important;
}

/* Remove View Transitions */
::view-transition-old(*),
::view-transition-new(*) {
  animation: none !important;
}

.callout .callout-title-icon {
  display: block !important;
}
```

```css global
/* Detect Slow Refresh Rates (E-Ink) */
@media screen and (update: slow),
       screen and (monochrome),
       screen and (prefers-contrast: more) {
  :root {
    --color-background: white !important;
    --color-foreground: black !important;
    --color-accent: black !important;
    --color-link: black !important;
    --color-header: black !important;
    --color-light-background: white !important;
    --color-light-foreground: black !important;
    --color-dark-background: white !important;
    --color-dark-foreground: black !important;
    --color-muted: black !important;
    --color-subtle: black !important;
    --color-border: black !important;
    --color-surface: white !important;
    --shadow: none !important;
    --filter-blur: none !important;
    --border: var(--stroke-width) solid black !important;
    --stroke-width: 2px !important;
    --stroke-width-lg: 3px !important;
  }

  *,
  *::before,
  *::after {
    transition: none !important;
    animation: none !important;
    scroll-behavior: auto !important;
  }

  .card,
  .button,
  button,
  a.btn,
  input,
  textarea,
  select,
  pre,
  blockquote,
  aside,
  .callout,
  img:not([src*=".svg"]) {
    box-shadow: none !important;
    border: var(--stroke-width) solid black !important;
  }

  body {
    -webkit-font-smoothing: none;
    -moz-osx-font-smoothing: grayscale;
  }

  h1, h2, h3, h4, h5, h6 {
    font-weight: 900 !important;
    color: black !important;
  }

  p, li, td, th, dt, dd {
    color: black !important;
    font-weight: 400 !important;
  }

  strong, b {
    font-weight: 900 !important;
  }

  img:not([src*=".svg"]) {
    filter: grayscale(100%) contrast(120%) !important;
  }

  * {
    background-image: none !important;
  }

  a {
    color: black !important;
    text-decoration: underline !important;
    text-decoration-thickness: var(--stroke-width) !important;
  }

  button,
  a.btn,
  input,
  textarea,
  select {
    background: white !important;
    color: black !important;
    border: var(--stroke-width) solid black !important;
  }

  button:hover,
  a.btn:hover {
    background: black !important;
    color: white !important;
  }

  code,
  pre,
  pre code {
    background: white !important;
    color: black !important;
    border: var(--stroke-width) solid black !important;
  }

  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }

  .callout .callout-title-icon {
    display: block !important;
  }
}
```
