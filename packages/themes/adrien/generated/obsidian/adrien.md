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
theme: adrien
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #E8F5E9;
    --color-light-foreground: #263238;
    --color-light-accent: #448AFF;
    --color-light-red: #FFAB91;
    --color-light-orange: #FFCC80;
    --color-light-yellow: #FFF59D;
    --color-light-green: #A5D6A7;
    --color-light-cyan: #81D4FA;
    --color-light-blue: #448AFF;
    --color-light-magenta: #CE93D8;
    --font-header: "Hello Headline", "Heyam", "Chalkboard SE", "Comic Sans MS", cursive;
    --font-serif: "Heyam", "Chalkboard SE", "Comic Sans MS", cursive;
    --font-sans: "Oktah Round", "Quicksand", "Varela Round", "Comic Sans MS", system-ui, sans-serif;
    --font-monospace: "Comic Mono", monospace;
    --font-size: 1.125rem;
    --line-height: 1.6;
    --optical-ratio: 1.333;
    --radius: 1rem;
    --stroke-width: 3px;
    --shadow-color: 200deg 50% 50%;
    --shadow-strength: 0.15;
    --ease-standard: cubic-bezier(0.68, -0.55, 0.265, 1.55);
    --ease-snappy: cubic-bezier(0.68, -0.55, 0.265, 1.55);
    --stnd-button-radius: 9999px;
    --stnd-card-radius: 1.5rem;

    /* ─── Custom rules for Adrien ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #E8F5E9;
    --color-light-foreground: #263238;
    --color-light-accent: #448AFF;
    --color-light-red: #FFAB91;
    --color-light-orange: #FFCC80;
    --color-light-yellow: #FFF59D;
    --color-light-green: #A5D6A7;
    --color-light-cyan: #81D4FA;
    --color-light-blue: #448AFF;
    --color-light-magenta: #CE93D8;
    --font-header: "Hello Headline", "Heyam", "Chalkboard SE", "Comic Sans MS", cursive;
    --font-serif: "Heyam", "Chalkboard SE", "Comic Sans MS", cursive;
    --font-sans: "Oktah Round", "Quicksand", "Varela Round", "Comic Sans MS", system-ui, sans-serif;
    --font-monospace: "Comic Mono", monospace;
    --font-size: 1.125rem;
    --line-height: 1.6;
    --optical-ratio: 1.333;
    --radius: 1rem;
    --stroke-width: 3px;
    --shadow-color: 200deg 50% 50%;
    --shadow-strength: 0.15;
    --ease-standard: cubic-bezier(0.68, -0.55, 0.265, 1.55);
    --ease-snappy: cubic-bezier(0.68, -0.55, 0.265, 1.55);
    --stnd-button-radius: 9999px;
    --stnd-card-radius: 1.5rem;

    /* ─── Custom rules for Adrien ───────────────────────────── */
    // adrien theme — token VALUES live in tokens.yaml (single source of truth).
    // This file keeps only web-only structural CSS (adrien currently has none).
    // Fonts are loaded via @stnd/fonts package dependencies (see index.module.js).

    /*!
     * Theme: Adrien (Playful & Fun)
     * - Designed for a 4-year-old's delight!
     * - Bright colors, rounded shapes, large type, and bouncy interactions.
     */
}
```
