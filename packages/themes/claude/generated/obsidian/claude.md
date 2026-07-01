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
theme: claude
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: oklch(0.98 0.01 95.1);
    --color-light-foreground: oklch(0.34 0.03 95.72);
    --color-light-accent: oklch(0.62 0.14 39.04);
    --color-dark-foreground: oklch(0.81 0.01 93.01);
    --color-dark-background: oklch(0.27 0 106.64);
    --color-dark-accent: oklch(0.67 0.13 38.76);
    --color-accent: var(--color-light-accent);
    --color-code: var(--color-foreground);
    --color-bold: var(--color-light-accent);
    --color-italic: color-mix( in srgb, var(--color-accent) 65%, var(--color-foreground) );
    --font-serif: "Ibarra Real Nova", Georgia, "Times New Roman", serif;
    --font-monospace: "MonoLisa", ui-monospace, SFMono-Regular, Menlo, Monaco, "Roboto Mono", monospace;
    --optical-ratio: 1.414;
    --claude-opacity: 18%;
    --color-border: color-mix(in srgb, var(--color-foreground) 6%, transparent);

    /* ─── Custom rules for Claude ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: oklch(0.98 0.01 95.1);
    --color-light-foreground: oklch(0.34 0.03 95.72);
    --color-light-accent: oklch(0.62 0.14 39.04);
    --color-dark-foreground: oklch(0.81 0.01 93.01);
    --color-dark-background: oklch(0.27 0 106.64);
    --color-dark-accent: oklch(0.67 0.13 38.76);
    --color-accent: var(--color-light-accent);
    --color-code: var(--color-foreground);
    --color-bold: var(--color-light-accent);
    --color-italic: color-mix( in srgb, var(--color-accent) 65%, var(--color-foreground) );
    --font-serif: "Ibarra Real Nova", Georgia, "Times New Roman", serif;
    --font-monospace: "MonoLisa", ui-monospace, SFMono-Regular, Menlo, Monaco, "Roboto Mono", monospace;
    --optical-ratio: 1.414;
    --claude-opacity: 18%;
    --color-border: color-mix(in srgb, var(--color-foreground) 6%, transparent);

    /* ─── Custom rules for Claude ───────────────────────────── */
    /* Light theme foundations (OKLCH tuned) */

      /* Dark theme counterparts (kept expressive, slightly muted) */

      /* Semantic / alias tokens */

      /* Typographic voice */

      /* Utility */

      .dark {
        --color-accent: var(--color-dark-accent);
        --color-bold: var(--color-dark-accent);
      }

      /* Headings labeled for quick theme debugging */
      :is(h1, h2, h3, h4, h5, h6) {
        position: relative;
        border: none;
      }

      :is(h1, h2, h3, h4, h5, h6)::before {
        content: "";
        opacity: var(--claude-opacity);
        font-size: var(--size-sm);
        color: var(--color-foreground);
        font-weight: 400;
        font-style: italic;
        font-family: var(--font-monospace);
        position: absolute;
        top: 0;
        left: calc(var(--space) * -1);
        transform: translateX(-100%);
      }

      h1::before {
        content: "h1";
      }
      h2::before {
        content: "h2";
      }
      h3::before {
        content: "h3";
      }
      h4::before {
        content: "h4";
      }
      h5::before {
        content: "h5";
      }
      h6::before {
        content: "h6";
      }

      /* Prose niceties */
      :is(article, .prose) {
        background: transparent;
        color: var(--color-foreground);
        line-height: calc(var(--optical-ratio) + 0.25);
      }

      /* Small interactive touches */
      a {
        color: var(--color-accent);
        text-decoration: underline dotted;
        &:hover {
          text-decoration-style: solid;
        }
      }
}
```
