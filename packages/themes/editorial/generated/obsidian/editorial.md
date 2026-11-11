---
aliases: []
created: 2026-09-25 01:44
modified: 2026-11-03 15:19
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: editorial
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="editorial"] {
    /* ─── Design tokens (Editorial) ───────────────────────────── */
    --color-light-foreground: #292827;
    --color-light-background: #f7f6f4;
    --color-light-accent: #1f4f82;
    --shadow: none;
    --color-dark-background: #292827;
    --color-dark-foreground: #f7f6f4;
    --color-dark-accent: #8fb4ff;
    --font-text: "Literata", "Georgia", serif;
    --font-header: "Fraunces", "Georgia", serif;
    --font-weight-header: 400;
    --font-display: "Fraunces", "Georgia", serif;
    --font-interface: "Instrument Sans";
    --radius: var(--radius-sm);
    --mobile-line-height: 1.2;
    --gap-nl: var(--leading);
    --color-light-muted: color-mix( in srgb, var(--color-foreground) 75%, var(--color-background) );
    --ratio: 1.25;
    --density: 1.55;
    --reading-width: 38rem;
}

body.stnd-adapter[data-stnd-theme="editorial"] {
    :is(.callout-title, .callout-title-inner),
    > summary {
    padding: 0 var(--space-d2);
    }
}
```
