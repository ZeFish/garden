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
theme: technical
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-color {
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f9f7f5;
    --color-light-foreground: #212121;
    --color-light-border: #aed0ff;
    --color-dark-background: #1a1a1a;
    --color-dark-foreground: #e0e0e0;
    --color-dark-border: #333333;
    --color-accent: #e28400;
    --font-text: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-header: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-monospace: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-serif: "Source Serif 4";
    --line-height: 1.25;

    /* ─── Custom rules for Technical ───────────────────────────── */
    /* ─── Design Tokens ──────────────────────────────────────── */
    --color-light-background: #f9f7f5;
    --color-light-foreground: #212121;
    --color-light-border: #aed0ff;
    --color-dark-background: #1a1a1a;
    --color-dark-foreground: #e0e0e0;
    --color-dark-border: #333333;
    --color-accent: #e28400;
    --font-text: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-header: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-monospace: "Berkeley Mono", "IBM Plex Mono", "Menlo", "Consolas", monospace;
    --font-serif: "Source Serif 4";
    --line-height: 1.25;

    /* ─── Custom rules for Technical ───────────────────────────── */
    background: var(--color-surface);

      body {
        max-width: calc(var(--line-width) + var(--space-4));
        margin-inline: auto;
        background: var(--color-background);
        box-shadow: var(--shadow-lg);
        padding-top: 0 !important;
      }

      main {
        padding-block: var(--space-10);
        margin-top: 0 !important;
        border: 0;
        padding-inline: 0;

        h1 {
          text-align: left;
        }

        h2 {
          border-bottom: var(--border);
          padding-block-end: var(--space);
        }
      }

      /* Spec-sheet numbering: 1.0, 2.0 … 2.1, 2.2 */
      .prose {
        counter-reset: spec;
      }
      .prose h2 {
        counter-increment: spec;
        counter-reset: subspec;
      }
      .prose h2::before {
        content: counter(spec) ".0\2002";
        color: var(--color-accent);
      }
      .prose h3 {
        counter-increment: subspec;
      }
      .prose h3::before {
        content: counter(spec) "." counter(subspec) "\2002";
        color: var(--color-accent);
      }

      /* Inline code as machined parts */
      .prose code:not(pre code) {
        border: 1px solid var(--color-border);
        padding-inline: 0.3em;
      }

      /* Data tables: labelled like a parts list */
      table th {
        font-size: var(--size-xs);
        text-transform: uppercase;
        letter-spacing: 0.06em;
      }
      table {
        font-variant-numeric: tabular-nums;
      }

      /* Callouts carry the safety stripe */
      .callout {
        border-left: 3px solid var(--color-accent);
      }

      footer {
        margin-top: 0 !important;
        border-top: 0;
      }
}
```
