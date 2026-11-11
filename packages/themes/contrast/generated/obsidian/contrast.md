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
theme: contrast
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="contrast"] {
    /* ─── Design tokens (High Contrast) ───────────────────────────── */
    --color-light-background: #ffffff;
    --color-light-foreground: #000000;
    --color-dark-background: #000000;
    --color-dark-foreground: #ffffff;
    --color-light-accent: #0050ff;
    --color-dark-accent: #ffff00;
    --color-light-border: var(--color-foreground);
    --font-text: "Atkinson Hyperlegible Next", "Inter", sans-serif;
    --font-header: "Inter", sans-serif;
    --font-weight: 500;
    --font-header-weight: 800;
    --font-header-letter-spacing: 0.02em;
    --color-light-muted: var(--color-foreground);
    --color-light-subtle: var(--color-foreground);
    --ratio: 1.333;
    --density: 1.45;
}

body.stnd-adapter[data-stnd-theme="contrast"] {
/* ─── Custom rules for Contraste Élevé ───────────────────────────── */
/* High contrast strictly limits grayscales and relies on #000 and #fff */

  /* Use bright, pure colors for accents for maximum visibility */
  /* Bright Blue */
  /* Pure Yellow */
  /* Borders match text! */

  /* Highly legible font pairings */
  /* Slightly thicker base weight */
  /* Max boldness */

  /* High contrast elements must have distinct outlines */
  :focus-visible {
    outline: calc(var(--stroke-width) * 4) solid var(--color-accent);
    outline-offset: calc(var(--stroke-width) * 4);
    border-radius: calc(var(--stroke-width) * 4);
  }

  button,
  input,
  select,
  textarea,
  .module-card,
  :is(.markdown-reading-view blockquote, .markdown-rendered blockquote, .HyperMD-quote, .reveal blockquote, .slides blockquote),
  :is(.markdown-reading-view pre, .markdown-rendered pre, .markdown-preview-view pre, .cm-embed-block:has(pre), .reveal pre, .slides pre) {
    border: var(--stroke-width) solid var(--color-foreground) !important;
    border-radius: var(--radius);
  }

  /* Text elements get stronger treatment */
  :is(.markdown-reading-view h1, .HyperMD-header-1, .inline-title, .reveal h1, .slides h1),
  :is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2),
  :is(.markdown-reading-view h3, .HyperMD-header-3, .reveal h3, .slides h3),
  :is(.markdown-reading-view h4, .HyperMD-header-4, .reveal h4, .slides h4),
  :is(.markdown-reading-view h5, .HyperMD-header-5, .reveal h5, .slides h5),
  :is(.markdown-reading-view h6, .HyperMD-header-6, .reveal h6, .slides h6) {
    text-decoration-thickness: calc(var(--stroke-width) * 3);
    text-underline-offset: calc(var(--stroke-width) * 3);
  }
  img {
    filter: contrast(1.2);
    /* Slightly increase image contrast */
  }

  a {
    color: var(--color-accent);
    text-decoration: underline;
    text-decoration-thickness: 3px;
    font-weight: 700;
  }

  /* Ensure text over accent background is readable (like buttons) */
  .action-button,
  button:not(.ghost, .outline, .link, .icon, .accent, .destructive),
  a.btn:not(.ghost, .outline, .link, .icon, .accent, .destructive) {
    background: var(--color-accent);
    color: var(--color-background);
    border: calc(var(--stroke-width) * 4) solid var(--color-background) !important;
    box-shadow: 0 0 0 calc(var(--stroke-width) * 4) var(--color-accent);
  }
}
```
