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
theme: mono
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="mono"] {
    /* ─── Design tokens (Mono) ───────────────────────────── */
    --color-light-foreground: #0a0a0a;
    --color-light-background: #f7f5f0;
    --color-light-red: #af3029;
    --color-light-orange: #bc5215;
    --color-light-yellow: #ad8301;
    --color-light-green: #66800b;
    --color-light-cyan: oklch(45.26% 0.0839 191.25);
    --color-light-blue: #205ea6;
    --color-light-purple: #5e409d;
    --color-light-pink: #a02f6f;
    --color-dark-foreground: #f7f5f0;
    --color-dark-background: #0a0a0a;
    --color-light-accent: #ff3300;
    --color-dark-accent: #ff5a1f;
    --font-monospace: "IBM Plex Mono", "JetBrains Mono", monospace;
    --color-light-bold: var(--color-accent);
    --color-light-italic: var(--color-foreground);
    --font-text: "IBM Plex Mono", "JetBrains Mono", monospace;
    --font-header: "IBM Plex Mono", "JetBrains Mono", monospace;
    --font-interface: "IBM Plex Mono", "JetBrains Mono", monospace;
    --density: 1.45;
    --bold-weight: 700;
    --font-feature: "zero", "calt", "cv01", "cv07", "cv10", "cv11", "cv14", "cv16", "cv17", "cv18", "ss01";
    --font-header-feature: "liga", "calt", "case", "kern", "cv01", "cv02", "cv03", "cv04", "cv06", "cv09", "cv10", "cv11", "cv12", "cv13";
    --font-header-line-height: 1;
    --font-header-letter-spacing: 0.08em;
    --ratio: 1.2;
    --reading-width: 44rem;
}

/* ─── Custom rules for Mono — NYC street-fashion spec-sheet ─────────────
   Every element reads like a garment tag: monospace throughout, tracked-out
   caps for headers, a hazard-orange accent doing the work a hangtag would. */
body.stnd-adapter[data-stnd-theme="mono"] {







  :is(.markdown-reading-view table, .markdown-rendered table, .cm-embed-block:has(table), .reveal table, .slides table),
  th,
  td {
    font-family: var(--font-monospace);
    border-color: var(--color-foreground);
  }
  th {
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--color-accent);
  }

  :is(code, .cm-inline-code) {
    background: color-mix(in srgb, var(--color-foreground) 8%, transparent);
  }

  img {
    filter: none !important;
    mix-blend-mode: normal !important;
  }
}
```
