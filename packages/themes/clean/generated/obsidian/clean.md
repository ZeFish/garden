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
theme: clean
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --shadow: none;
    --color-light-background: white;
    --color-light-foreground: #444;
    --color-dark-foreground: #ccc;
    --color-dark-background: #222;
    --font-text: "Cargo Diatype";
    --font-header: "Kalice";
    --font-header-weight: 300;
    --font-header-letter-spacing: 0.03em;
    --optical-ratio: 1.414;
    --line-width: var(--line-width-sm);
    --color-border: color-mix(in srgb, var(--color-foreground) 0%, transparent);
    --color-surface: color-mix( in srgb, var(--color-foreground) 2%, var(--color-background) );

    /* ─── Custom rules for Clean ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --shadow: none;
    --color-light-background: white;
    --color-light-foreground: #444;
    --color-dark-foreground: #ccc;
    --color-dark-background: #222;
    --font-text: "Cargo Diatype";
    --font-header: "Kalice";
    --font-header-weight: 300;
    --font-header-letter-spacing: 0.03em;
    --optical-ratio: 1.414;
    --line-width: var(--line-width-sm);
    --color-border: color-mix(in srgb, var(--color-foreground) 0%, transparent);
    --color-surface: color-mix( in srgb, var(--color-foreground) 2%, var(--color-background) );

    /* ─── Custom rules for Clean ───────────────────────────── */
    h1 {
        margin-block-start: var(--space-7);
        margin-block-end: var(--space-7);
        text-align: center;
        letter-spacing: 0.1em;
      }

      blockquote,
      pre {
        background: transparent;
        color: var(--color-foreground);

        .copy-button {
          position: absolute;
          top: 0;
          right: 0;
        }
      }

      pre {
        border: 0;
        background: var(--color-surface);

        .copy-button {
          position: absolute;
          top: var(--space-d2);
          right: var(--space-d2);
        }
      }

      blockquote {
        border: 0;
        border-left: 1px solid var(--color-muted);
        color: var(--color-muted);
        font-family: Kalice;
        margin-inline-start: var(--leading);
        padding-inline-start: var(--leading);
        padding-inline-end: var(--space);
        line-height: var(--line-height);
      }
}
```
