---
aliases: []
created: 2026-10-25 23:54
modified: 2026-11-03 15:19
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: untitled
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="untitled"] {
    /* ─── Design tokens (Untitled) ───────────────────────────── */
    --color-dark-foreground: #cccccc;
    --color-dark-background: #101010;
    --color-light-background: #fafafa;
    --color-light-foreground: #1c1c1c;
    --color-light-accent: #c1443c;
    --optical-ratio: var(--ratio-golden);
    --ratio-mobile: var(--ratio-golden);
    --shadow: none;
    --shadow-inset: none;
    --font-monospace: "IBM Plex Mono", monospace;
    --font-text: "Instrument Sans", sans-serif;
    --font-header: "Instrument Sans", sans-serif;
    --font-interface: "Instrument Sans", sans-serif;
    --font-header-letter-spacing: -0.04em;
    --page-padding: var(--space);
    --ratio: 1.618;
}

body.stnd-adapter[data-stnd-theme="untitled"] {
  /* ─── Custom rules for Untitled (The Gallery / Museum White Cube) ───────────────────────────── */
  .prose {
    display: block;
  }

  body {
    max-width: 100%;
  }

  --img-padding: var(--space);

  .stnd-toc {
    display: none !important;
  }

  .prose p:has(img) {
    grid-column: full;
    margin-inline: 0 !important;
    margin-block: var(--img-padding);
  }

  /* The placard: narrow, quiet, beside the work in spirit */
  .prose :not(p:has(img)) {
    max-width: var(--prose-width);
  }

  /* Captions recede like wall labels */
  .callout[data-callout="caption"] {
    display: block;
    text-align: center;
    font-size: var(--scale-d3);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-block-start: calc(var(--img-padding) * -1);
    margin-block-end: var(--img-padding);
    margin-inline: auto;
  }

  :is(.markdown-reading-view blockquote, .markdown-rendered blockquote, .HyperMD-quote, .reveal blockquote, .slides blockquote) {
    margin: var(--space-6) auto;
    font-size: var(--scale-2);
    padding: var(--space-2);
  }

  /* Exhibition titles: present, never loud */
  :is(.markdown-reading-view h1, .HyperMD-header-1, .inline-title, .reveal h1, .slides h1),
  :is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2),
  :is(.markdown-reading-view h3, .HyperMD-header-3, .reveal h3, .slides h3) {
    text-align: left;
    font-weight: 500;
    text-wrap: balance;
  }
  :is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2),
  :is(.markdown-reading-view h3, .HyperMD-header-3, .reveal h3, .slides h3) {
    margin-block-start: var(--space-10);
  }
  :is(:is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2), :is(.markdown-reading-view h3, .HyperMD-header-3, .reveal h3, .slides h3)) + p {
    margin-top: var(--space);
  }

  /* A horizontal rule is a walk to the next room */
  :is(hr, .HyperMD-hr, .reveal hr, .slides hr) {
    border: 0;
    background: none;
    height: 0;
    margin-block: var(--space-12);
  }

  footer {
    max-width: 100% !important;
  }
}
```
