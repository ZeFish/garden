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
theme: mariage
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-foreground: #1c1a19;
    --color-light-background: #f4f1eb;
    --color-dark-foreground: #f4f1eb;
    --color-dark-background: #1c1a19;
    --color-light-accent: var(--color-light-foreground);
    --color-dark-accent: var(--color-dark-foreground);
    --font-text: "Montserrat";
    --font-header: "Magnite";
    --font-interface: "Instrument Sans", system-ui, sans-serif;
    --font-monospace: var(--text-normal);
    --font-header-weight: 400;
    --font-header-line-height: 1.1;
    --optical-ratio: 1.614;
    --color-light-base-100: #1c1a19;
    --color-light-base-00: #f4f1eb;
    --color-dark-base-100: #f4f1eb;
    --color-dark-base-00: #1c1a19;
    --color-accent: var(--text-normal);
    --color-bold: var(--text-normal);
    --color-italic: var(--text-normal);
    --font-ratio: 1.614;
    --line-height-normal: 1.8em;
    --h1-size: 5rem;
    --h2-size: 4rem;
    --h3-size: 3rem;
    --h4-size: 3rem;

    /* ─── Custom rules for Mariage ───────────────────────────── */
    }

      h1, h2, h3, h4, h5, h6 {
    	  font-weight: 400;
    	  letter-spacing: 0em;
      }
      body { -webkit-font-smoothing: antialiased; }
      .dark body { -webkit-font-smoothing: antialiased; }

      article h1,
      article h2,
      article h3,
      article h4,
      article h5,
      article h6,
      article table th,
      article table td { text-align:center; }

      article p {margin:auto;
}
```
