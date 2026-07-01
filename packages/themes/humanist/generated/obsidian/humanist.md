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
theme: humanist
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: oklch(0.98 0.01 95.1);
    --color-light-foreground: #2b2b2b;
    --color-light-accent: #d65d0e;
    --color-accent: #d65d0e;
    --color-dark-foreground: oklch(0.81 0.01 93.01);
    --color-dark-background: oklch(0.27 0 106.64);
    --color-dark-accent: oklch(0.67 0.13 38.76);
    --color-italic: var(--color-blue);
    --font-sans: "National Park";
    --font-text: "National Park";
    --font-feature: "ss01", "ss02";
    --font-serif: Kalice;
    --font-header: Kalice, Newsreader;
    --font-interface: "Kalice";
    --font-header-weight: 400;
    --font-header-line-height: 1.1;
    --font-header-letter-spacing: 0em;
    --font-weight-bold: 600;
    --stroke-width: 2px;
    --gap-body: var(--space-3);
    --color-light-italic: var(--color-blue);
    --color-light-bold: var(--color-accent);
    --color-dark-italic: var(--color-blue);
    --color-dark-bold: var(--color-accent);
    --font-monospace: "MonoLisa";
    --bold-weight: 500;
    --font-density: 1.6;
    --font-ratio: 1.414;
    --font-line-width: 35em;

    /* ─── Custom rules for Humanist ───────────────────────────── */
    }
     .markdown-reading-view h1,
     .cm-header-1,
     .HyperMD-header-1,
    .inline-title {
        text-align: center;
        padding: 2rlh 0;
        color: var(--color-foreground);
}
```
