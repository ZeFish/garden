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
theme: reflexion
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f5f2ec;
    --color-light-foreground: #2e2a25;
    --color-light-accent: #7a6455;
    --color-dark-background: #1e1b18;
    --color-dark-foreground: #d4cec5;
    --color-dark-accent: #b09e8c;
    --font-text: "Source Serif 4", serif;
    --font-header: "Source Serif 4", serif;
    --font-interface: "Inter", system-ui, sans-serif;
    --font-monospace: "IBM Plex Mono", monospace;
    --font-header-weight: 600;
    --font-header-letter-spacing: -0.02em;
    --font-header-line-height: 1.2;

    /* ─── Custom rules for Réflexion ───────────────────────────── */
    --color-light-background: #fefdf9; /* Ivory - Very subtle warmth, almost white — keeps it clean. */
    --color-light-background: #f9f6ef; /* Seashell - Soft warmth, still feels like sunlight on paper. */
    --color-light-background: #fdfdfc; /* Snow Drift - Near-white with the tiniest touch of warmth. */
    --color-light-background: #fdf5e6; /* Old Lace - A classic — slightly more yellow but elegant. */
    --color-light-background: #fffcf0;
    --color-light-background: #fefdf9;
    --color-light-foreground: #282726;

    --color-dark-background: oklch(19.28% 0.0101 70.89);
    --color-dark-foreground: oklch(80% 0.0227 74.79);

    		--color-light-accent: var(--color-red);
    --color-dark-accent: var(--color-red);

    --font-ratio: 1.414;
    --marge-block: 1.5;
    --font-density: 1.5;
    --font-line-width: 35rem;

    --font-text: "Fern", "Graveur Variable", Bookerly;
    --font-weight: 450;
    --font-feature: "liga", "onum", "kern";
    --font-variation: "";

    --font-interface: "Fern";

    --font-monospace: "Monaspace Xenon Var";
    --font-mono-feature: "onum" off;
    --font-mono-variation: "";

    --font-header: "Fern";
    --font-header-feature: "liga", "onum", "kern";
    --font-header-variation: "";
    --font-header-weight: 400;
    --font-header-line-height: 1;

    --color-bold: var(--color-red);
    --bold-weight: 550;

    --border: 0;
    --callout-default: var(--color-base-30);

    /* Light Mode Accent Colors */
    --color-light-red: #a12314; /* like aged brick or red clay */
    --color-light-orange: #c86a3d; /* terra cotta */
    --color-light-yellow: #c2a84a; /* mustard parchment */
    --color-light-green: #5e9d80; /* sage green */
    --color-light-cyan: #6ba4b6; /* antique blue-grey */
    --color-light-blue: #3b6d90; /* faded denim */
    --color-light-purple: #7a6c91; /* dusk lavender */
    --color-light-pink: #b97aa0; /* soft mauve rose */

    /* Dark Mode Accent Colors */
    --color-dark-red: #d95547; /* warm ember glow */
    --color-dark-orange: #b35f37; /* baked clay at dusk */
    --color-dark-yellow: #e0c168; /* candlelight gold */
    --color-dark-green: #7eb79c; /* moonlit sage */
    --color-dark-cyan: #84c3d6; /* cool teal mist */
    --color-dark-blue: #5a86a5; /* twilight lake */
    --color-dark-purple: #a58fc0; /* smoky lilac */
    --color-dark-pink: #e6a3d1; /* fading rose light */

    		/*
    .markdown-reading-view :is(p, li) {
        text-align: justify;
        text-align-last: left;
        text-wrap: pretty;
        hyphens: auto;
    }
    */

      

    .markdown-reading-view h1,
    .inline-title {
        text-align: center;
        margin-bottom: 6rlh;
        /*letter-spacing: 0.15em;
         /*text-transform: uppercase;* */
        font-feature-settings: "liga", "onum", "kern", "smcp";
    }

    .markdown-reading-view a {
        text-decoration: underline;
        text-decoration-color: color-mix(
            in oklab,
            var(--color-accent) 70%,
            transparent
        );
        color: var(--color-foreground);
    }
    .markdown-reading-view a:hover {
        color: var(--color-accent);
    }

    .markdown-source-view hr,
    .markdown-reading-view hr {
        --hr-thickness: 1px;
        margin: 4rlh 8rlh;
    }

    .markdown-reading-view .callout {
        border-color: color-mix(
            in oklab,
            var(--callout-color) 20%,
            var(--background-secondary)
        );
        background-color: var(--background-primary);
        border-radius: 0;
        border-top: 0;
        border-right: 0;
        border-bottom: 0;
        border-left-width: 0.25rlh;
    }

    .callout-title {
        color: var(--color-foreground);
    }

    .callout-content {
        border: 0;
        background: transparent;
        box-shadow: none;
    }
}
```
