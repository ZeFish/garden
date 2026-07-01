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
theme: mono
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-foreground: #100f0f;
    --color-light-background: #fffcf0;
    --color-light-red: #af3029;
    --color-light-orange: #bc5215;
    --color-light-yellow: #ad8301;
    --color-light-green: #66800b;
    --color-light-cyan: oklch(45.26% 0.0839 191.25);
    --color-light-blue: #205ea6;
    --color-light-purple: #5e409d;
    --color-light-pink: #a02f6f;
    --color-dark-foreground: #fffcf0;
    --color-dark-background: #100f0f;
    --color-light-accent: var(--text-normal);
    --color-dark-accent: var(--text-normal);
    --font-monospace: "Sohne Mono";
    --color-bold: var(--text-normal);
    --color-italic: var(--text-normal);
    --font-text: "Sohne Mono";
    --font-header: Inter;
    --font-interface: "Sohne Mono";
    --font-density: 1.5;
    --bold-weight: 700;
    --font-feature: "zero", "calt", "cv01", "cv07", "cv10", "cv11", "cv14", "cv16", "cv17", "cv18", "ss01";
    --font-header-feature: "liga", "calt", "case", "kern", "cv01", "cv02", "cv03", "cv04", "cv06", "cv09", "cv10", "cv11", "cv12", "cv13";
    --font-header-weight: 900;
    --font-header-line-height: 1em;
    --font-header-letter-spacing: -0.07em;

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
