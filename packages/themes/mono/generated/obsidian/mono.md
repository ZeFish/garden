---
aliases: []
created: 2026-07-07 20:18
modified: 2026-07-07 20:18
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: mono
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
[data-stnd-theme="mono"] {
    /* ─── Custom rules for Mono ───────────────────────────── */
    /* Dark */
    --color-dark-foreground: #fffcf0;
    --color-dark-background: #100f0f;

    --color-light-accent: var(--text-normal);
    --color-dark-accent: var(--text-normal);
    --font-monospace: var(--text-normal);
    --color-bold: var(--text-normal);
    --color-italic: var(--text-normal);

    --font-text: "Sohne Mono";
    --font-header: "Inter";
    --font-monospace: "Sohne Mono";
    --font-interface: "Sohne Mono";

    --font-density: 1.5;
    --bold-weight: 700;
    --font-feature:
        "zero", "calt", "cv01", "cv07", "cv10", "cv11", "cv14", "cv16", "cv17",
        "cv18", "ss01";
    --font-header-feature:
        "liga", "calt", "case", "kern", "cv01", "cv02", "cv03", "cv04", "cv06",
        "cv09", "cv10", "cv11", "cv12", "cv13";
    --font-header-weight: 900;
    --font-header-line-height: 1em;
    --font-header-letter-spacing: -0.07em;

    .markdown-reading-view img {
        filter: none !important;
        mix-blend-mode: normal !important;
    }
}
```
