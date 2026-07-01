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
theme: reveal
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #fdfdfc;
    --color-light-foreground: #212121;
    --color-light-border: rgba(33, 33, 33, 0.14);
    --color-dark-background: #1f1f1e;
    --color-dark-foreground: #ebebeb;
    --color-dark-border: rgba(235, 235, 235, 0.14);
    --color-accent: #d6202c;
    --font-text: "Inter", system-ui, sans-serif;
    --font-header: "DIN Condensed", Impact, "Arial Narrow", sans-serif;
    --font-monospace: "IBM Plex Mono", "SF Mono", monospace;
    --font-serif: "Newsreader", Georgia, serif;
    --line-height: 1.2;

    /* ─── Custom rules for Reveal ───────────────────────────── */
    /* ─── Foreground & Background ────────────────────────────── */
    --color-light-background: #fdfdfc;
    --color-light-foreground: #212121;
    --color-light-border: rgba(33, 33, 33, 0.14);
    --color-dark-background: #1f1f1e;
    --color-dark-foreground: #ebebeb;
    --color-dark-border: rgba(235, 235, 235, 0.14);

    /* ─── Accent ────────────────────────────────────────────── */
    --color-light-accent: #d6202c;
    --color-dark-accent: #d6202c;
    --color-accent: #d6202c;

    /* ─── Typography ────────────────────────────────────────── */
    --font-text: "Inter", system-ui, sans-serif;
    --font-header: "DIN Condensed", Impact, "Arial Narrow", sans-serif;
    --font-monospace: "IBM Plex Mono", "SF Mono", monospace;
    --font-interface: "IBM Plex Mono";
    --font-serif: "Newsreader", Georgia, serif;
    --font-density: 1.2;

    /* ─── Custom rules for Reveal ───────────────────────────── */
    h1, h2, h3, h4, h5, h6,
    .HyperMD-header-1, .HyperMD-header-2, .HyperMD-header-3,
    .HyperMD-header-4, .HyperMD-header-5, .HyperMD-header-6,
    .inline-title {
        font-family: var(--font-header) !important;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        font-weight: 700;
    }

    h1, .HyperMD-header-1, .inline-title {
        font-size: var(--size-2xl);
        letter-spacing: 0.12em;
        
        padding-block-end: var(--space-2);
    }

    h2, .HyperMD-header-2 {
        font-size: var(--size-xl);
        border-bottom: var(--border);
        padding-block-end: var(--space);
    }

    h3, .HyperMD-header-3 {
        font-size: var(--size-lg);
    }

    /* Leica safety styling */
    .callout {
        border-left: 3px solid var(--color-accent) !important;
        background: var(--color-surface-low) !important;
    }

    /* Technical tables */
    table th {
        font-family: var(--font-header);
        text-transform: uppercase;
        letter-spacing: 0.1em;
        font-size: var(--size-xs);
    }

    table {
        font-variant-numeric: tabular-nums;
    }

    /* Code tags as camera engravings */
    code:not(pre code) {
        background: var(--color-surface) !important;
        color: var(--color-foreground) !important;
        border: var(--border) !important;
        padding-inline: 0.3em !important;
        border-radius: var(--radius) !important;
        font-size: var(--size-xs) !important;
    }
}
```
