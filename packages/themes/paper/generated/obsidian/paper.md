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
theme: paper
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-foreground: #241b10;
    --color-light-background: #fffbe9;
    --color-light-red: #b44e41;
    --color-light-orange: #e28400;
    --color-light-yellow: #dbb539;
    --color-light-green: #5f9c53;
    --color-light-cyan: #1faba6;
    --color-light-blue: #308bb8;
    --color-light-purple: #bb90c1;
    --color-light-pink: #df9cbf;
    --color-dark-foreground: #9e7f5b;
    --color-dark-background: #1d2027;
    --color-dark-red: #9c392e;
    --color-dark-orange: #934b22;
    --color-dark-yellow: #8c7528;
    --color-dark-green: #446b32;
    --color-dark-cyan: #1c7571;
    --color-dark-blue: #1b6599;
    --color-dark-purple: #63409a;
    --color-dark-pink: #8b376a;
    --color-light-accent: var(--color-light-yellow) !important;
    --color-dark-accent: var(--color-light-yellow) !important;
    --optical-ratio: 1.6;
    --line-height: 1.2;
    --mobile-line-height: 1.2;
    --font-text: "Courier Prime";
    --font-feature: "";
    --font-variation: "wght" 400;
    --font-interface: var(--font-text);
    --font-monosapce: "IBM Plex Mono";
    --font-header: "Monosten", "Gorton Perfected", "Futura Now Var";
    --font-header-feature: "onum", "salt", "calt";
    --font-header-variation: "wght" 400, "wdth" 100;
    --font-header-line-height: 0.9em;
    --font-header-letter-spacing: 0em;
    --line-height-normal: 1.7em;

    /* ─── Custom rules for Paper ───────────────────────────── */
    &.theme-dark {
        --font-text: "JetBrains Mono";
        --font-monospace: "Voyager Mono";
        --font-interface: "Futura Now";
    }

    &.theme-light .markdown-reading-view a {
        text-decoration: underline !important;
        --shadow-color: color-mix(in oklab, currentcolor 20%, transparent);
        --shadow-distance: 0px;
        --shadow-depth: 0.5px;
        text-shadow:
            var(--shadow-depth) 0px var(--shadow-depth) var(--shadow-color),
            calc(var(--shadow-depth) * -1) 0px var(--shadow-depth)
                var(--shadow-color),
            0px var(--shadow-depth) var(--shadow-depth) var(--shadow-color);
    }

    .markdown-preview-view,
    .markdown-source-view {
        color: color-mix(in oklab, var(--text-normal) 90%, transparent);
        text-shadow: 0 0 0.5px var(--text-normal);

        --shadow-color: color-mix(in oklab, currentcolor 10%, transparent);
        --shadow-distance: 0px;
        --shadow-depth: 0.5px;
        text-shadow:
            var(--shadow-depth) 0px var(--shadow-depth) var(--shadow-color),
            calc(var(--shadow-depth) * -1) 0px var(--shadow-depth)
                var(--shadow-color),
            0px var(--shadow-depth) var(--shadow-depth) var(--shadow-color);
    }

    .inline-title,
    .markdown-reading-view :is(h1, h2, h3, h4, h5, h6) {
        text-align: left;
        color: color-mix(in oklab, currentcolor 90%, var(--background-primary));

        --shadow-color: color-mix(
            in oklab,
            currentcolor 30%,
            var(--background-primary)
        );
        --shadow-distance: 0px;
        --shadow-depth: 0.5px;
        text-shadow:
            var(--shadow-depth) 0px var(--shadow-depth) var(--shadow-color),
            calc(var(--shadow-depth) * -1) 0px var(--shadow-depth)
                var(--shadow-color),
            0px var(--shadow-depth) var(--shadow-depth) var(--shadow-color);
    }
}
```
