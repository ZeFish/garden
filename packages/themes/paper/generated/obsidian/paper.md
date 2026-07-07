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
theme: paper
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
[data-stnd-theme="paper"] {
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
