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
theme: humanist
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="humanist"] {
    /* ─── Design tokens (Humanist) ───────────────────────────── */
    --color-light-background: oklch(0.98 0.01 95.1);
    --color-light-foreground: #2b2b2b;
    --color-light-accent: #d65d0e;
    --color-dark-foreground: oklch(0.81 0.01 93.01);
    --color-dark-background: oklch(0.27 0 106.64);
    --color-dark-accent: oklch(0.67 0.13 38.76);
    --font-sans: "National Park", sans-serif;
    --font-text: "National Park", sans-serif;
    --font-feature: "ss01", "ss02";
    --font-serif: "fraunces", Georgia, serif;
    --font-header: "fraunces", Georgia, serif;
    --font-interface: "National Park", sans-serif;
    --font-weight-header: 300;
    --font-header-variation: 'SOFT' 100.0, 'WONK' 1.00;;
    --font-header-line-height: 1.1;
    --stroke-width: 0;
    --color-light-italic: var(--color-blue);
    --color-light-bold: var(--color-accent);
    --color-dark-italic: var(--color-blue);
    --color-dark-bold: var(--color-accent);
    --font-monospace: "JetBrains Mono", monospace;
    --bold-weight: 500;
    --density: 1.6;
    --ratio: 1.333;
    --reading-width: 38rem;
}

body.stnd-adapter[data-stnd-theme="humanist"] {
    :is(.markdown-reading-view blockquote, .markdown-rendered blockquote, .HyperMD-quote, .reveal blockquote, .slides blockquote) {
        font-family: var(--font-header);
        font-size: var(--scale-2);
        font-style: italic;
        border:0;
    }
}
```
