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
theme: newspaper
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #fffefd;
    --color-light-foreground: #1a1a1a;
    --color-light-accent: #1f4f82;
    --color-border: color-mix(in srgb, var(--color-foreground) 12%, transparent);
    --shadow: none;
    --optical-ratio: 1.414;
    --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
    --font-sans: Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
    --font-monospace: "MonoLisa", ui-monospace, SFMono-Regular, Menlo, Monaco, "Roboto Mono", monospace;

    /* ─── Custom rules for Newspaper ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #fffefd;
    --color-light-foreground: #1a1a1a;
    --color-light-accent: #1f4f82;
    --color-border: color-mix(in srgb, var(--color-foreground) 12%, transparent);
    --shadow: none;
    --optical-ratio: 1.414;
    --font-serif: "Merriweather", Georgia, "Times New Roman", serif;
    --font-sans: Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial;
    --font-monospace: "MonoLisa", ui-monospace, SFMono-Regular, Menlo, Monaco, "Roboto Mono", monospace;

    /* ─── Custom rules for Newspaper ───────────────────────────── */
    /* Core palette */ /* newsprint hint */ /* deep ink */ /* headline blue */ /* flat, ink-on-paper aesthetic */

      /* Fonts */

      /* Typographic tuning */
      h1,
      h2,
      h3,
      h4,
      h5,
      h6 {
        font-family: var(--font-serif);
        color: var(--color-light-foreground);
        margin-top: 0;
      }

      h1 {
        font-size: calc(var(--size-xl) * 1.15);
        line-height: 1.05;
        letter-spacing: -0.02em;
      }
      h2 {
        font-size: calc(var(--size-lg) * 1.05);
        line-height: 1.08;
      }
      p {
        color: var(--color-light-foreground);
      }

      .lede {
        font-family: var(--font-serif);
        font-size: calc(var(--size-md) * 1.05);
        color: color-mix(in srgb, var(--color-foreground) 70%, transparent);
        margin-bottom: var(--space);
      }

      blockquote {
        border-left: 3px solid
          color-mix(in srgb, var(--color-foreground) 8%, transparent);
        padding-inline-start: calc(var(--space) * 1);
        color: color-mix(in srgb, var(--color-foreground) 65%, transparent);
        font-style: italic;
      }

      /* Small utility for dense editorial columns */
      .byline {
        font-family: var(--font-sans);
        font-size: var(--size-sm);
        color: color-mix(in srgb, var(--color-foreground) 60%, transparent);
      }
}
```
