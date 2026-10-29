---
aliases: []
created: 2026-07-24 09:35
modified: 2026-10-29 20:15
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: documentation
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
[data-stnd-theme="documentation"] {
    /* ─── Custom rules for Documentation ───────────────────────────── */
    --color-light-shadow-base: color-mix(in srgb, var(--color-accent) 1%, transparent);
        --color-light-border: color-mix(in srgb, var(--color-accent) 15%, transparent);
        --shadow-glow: 0 4px var(--leading) oklch(from var(--color-shadow) l c h / 0.05);
        --rhythm-block-scale: 3;

        &.theme-dark,
        &[data-color-mode="dark"] {
            .stnd-code-block {
                background: var(--color-surface-raised);
            }
        }
        @media (prefers-color-scheme: dark) {
            &:not([data-color-mode="light"]) .stnd-code-block {
                background: var(--color-surface-raised);
            }
        }

      /* ── Headings — IBM Plex Serif, blue page title, ruled sections ── */
      :is(.markdown-reading-view h1, .HyperMD-header-1, .inline-title, .reveal h1, .slides h1) {
        color: var(--color-accent);
      }

      :is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2) {
        padding-bottom: 0.3em;
        border-bottom: 1px solid
          color-mix(in srgb, var(--color-accent) 12%, transparent);
      }

      .prose > .stnd-code-block {
        grid-column: wide;
        margin-inline: 0;
        box-shadow: var(--shadow);
      }

      /* ── Links — accent with translucent underline ── */
      a:not(.btn) {
        color: var(--color-link, var(--color-accent));
        text-decoration: underline;
        text-decoration-color: color-mix(in srgb, currentColor 25%, transparent);
        text-underline-offset: 3px;

        &:hover {
          text-decoration-color: color-mix(in srgb, currentColor 55%, transparent);
        }
      }

      /* ── Inline :is(code, .cm-inline-code) — blue-tinted chip, warm ink ── */
      :not(:is(.markdown-reading-view pre, .markdown-rendered pre, .markdown-preview-view pre, .cm-embed-block:has(pre), .reveal pre, .slides pre)) > :is(code, .cm-inline-code) {
        background: color-mix(in srgb, var(--color-accent) 10%, transparent);
        color: var(--color-code);
        border-radius: 4px;
        padding: 0.1em 0.35em;
        font-size: 0.875em;
      }

      /* ── Keybinding chips — flat, bordered, no raised effect ── */
      kbd {
        background: var(--color-surface-overlay);
        background-image: none;
        border: 1px solid var(--color-border);
        border-radius: 4px;
        box-shadow: none;
        padding: 0.1em 0.4em;
        font-size: 0.8em;
      }



      /* ── Tables — tinted header, hairline borders, zebra rows ── */
      :is(.markdown-reading-view table, .markdown-rendered table, .cm-embed-block:has(table), .reveal table, .slides table) {
        th {
          background: color-mix(in srgb, var(--color-accent) 10%, transparent);
        }

        th,
        td {
          border: 1px solid color-mix(in srgb, var(--color-accent) 15%, transparent);
        }

        tbody tr:nth-child(even) {
          background: color-mix(in srgb, var(--color-foreground) 4%, transparent);
        }
      }

      /* ── Blockquotes — boxed cyan-tinted note, Zed style ── */
      :is(.markdown-reading-view blockquote, .markdown-rendered blockquote, .HyperMD-quote, .reveal blockquote, .slides blockquote) {
        background: color-mix(in srgb, var(--color-cyan) 8%, transparent);
        border: 1px solid color-mix(in srgb, var(--color-cyan) 30%, transparent);
        border-radius: var(--radius);
        padding: var(--space);
        color: var(--color-foreground);
      }

      /* ── Rules — the faint blue divider ── */
      :is(hr, .HyperMD-hr, .reveal hr, .slides hr) {
        border: 0;
        border-top: 1px solid
          color-mix(in srgb, var(--color-accent) 10%, transparent);
        background: transparent;
      }

      .doc-card {
        margin-top: 0px !important;
      }
}
```
