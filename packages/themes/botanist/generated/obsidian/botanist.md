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
theme: botanist
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f6fbf2;
    --color-light-foreground: #0b2f19;
    --color-dark-foreground: var(--color-light-foreground);
    --color-dark-background: var(--color-light-background);
    --color-light-green: #2f6f3f;
    --color-light-accent: var(--color-light-green);
    --color-light-yellow: #c9b77f;
    --color-light-brown: #8b5a3c;
    --color-light-cyan: #2a8576;
    --color-light-blue: #2e6d8f;
    --color-accent: var(--color-light-accent);
    --color-code: var(--color-foreground);
    --color-bold: var(--color-light-brown);
    --color-italic: var(--color-light-green);
    --font-sans: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
    --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
    --font-monospace: "MonoLisa";
    --optical-ratio: 1.414;
    --shadow: 0 1px 0 rgba(0, 0, 0, 0.04);
    --color-border: color-mix(in srgb, var(--color-foreground) 8%, transparent);

    /* ─── Custom rules for Botanist ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f6fbf2;
    --color-light-foreground: #0b2f19;
    --color-dark-foreground: var(--color-light-foreground);
    --color-dark-background: var(--color-light-background);
    --color-light-green: #2f6f3f;
    --color-light-accent: var(--color-light-green);
    --color-light-yellow: #c9b77f;
    --color-light-brown: #8b5a3c;
    --color-light-cyan: #2a8576;
    --color-light-blue: #2e6d8f;
    --color-accent: var(--color-light-accent);
    --color-code: var(--color-foreground);
    --color-bold: var(--color-light-brown);
    --color-italic: var(--color-light-green);
    --font-sans: "Inter", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
    --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
    --font-monospace: "MonoLisa";
    --optical-ratio: 1.414;
    --shadow: 0 1px 0 rgba(0, 0, 0, 0.04);
    --color-border: color-mix(in srgb, var(--color-foreground) 8%, transparent);

    /* ─── Custom rules for Botanist ───────────────────────────── */
    /* Base tones */ /* soft green-tinged paper */ /* deep forest ink */

      /* Accent system */ /* primary botanical accent */ /* dried leaf highlight */ /* soil / stem accent */ /* water/teal note */ /* airy cool accent */

      /* Semantic aliases */

      /* Typography */

      /* Utility tokens */

      /* Dark tweaks */
      .dark {
        --color-accent: var(--color-light-cyan);
        --color-bold: var(--color-light-green);
      }

      /* Gentle UI flourishes */
      :is(.callout, .box, .card) {
        background-color: color-mix(
          in srgb,
          var(--color-light-green) 4%,
          transparent
        );
        border-left: 4px solid
          color-mix(in srgb, var(--color-light-green) 12%, transparent);
        padding-inline: calc(var(--space) * 1.25);
      }

      :is(h1, h2, h3) {
        color: var(--color-light-foreground);
      }

      /* Keep prose neutral, slight botanical hint for large surfaces */
      :is(article, section, .prose) {
        background: transparent;
      }
}
```
