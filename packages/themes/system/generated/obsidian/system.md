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
theme: system
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f9f7f2;
    --color-light-foreground: #1a1a1a;
    --color-light-accent: #d65d0e;
    --color-dark-foreground: #f9f7f2;
    --color-dark-background: #1a1a1a;
    --color-dark-accent: #d65d0e;
    --color-link: var(--color-accent);
    --font-text: "Instrument Sans";
    --font-header: Kalice;
    --font-interface: "IBM Plex Mono", monospace;
    --font-monospace: "IBM Plex Mono", monospace;
    --radius: 0;

    /* ─── Custom rules for System ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f9f7f2;
    --color-light-foreground: #1a1a1a;
    --color-light-accent: #d65d0e;
    --color-dark-foreground: #f9f7f2;
    --color-dark-background: #1a1a1a;
    --color-dark-accent: #d65d0e;
    --color-link: var(--color-accent);
    --font-text: "Instrument Sans";
    --font-header: Kalice;
    --font-interface: "IBM Plex Mono", monospace;
    --font-monospace: "IBM Plex Mono", monospace;
    --radius: 0;

    /* ─── Custom rules for System ───────────────────────────── */
    pre {
        box-shadow: none !important;
        background: var(--color-dark-background);
        color: var(--color-dark-foreground);
      }

      h2 {
        color: var(--color-accent);
        font-family: var(--font-interface);
      }
}
```
