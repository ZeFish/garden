---
type: theme
theme: documentation
title: Documentation
description: Registers the Documentation theme.
fonts:
  - "@stnd/fonts/ia-writer"
  - "@stnd/fonts/ibm-plex"
created: 2026-07-24 09:35
modified: 2026-11-24 07:12
tags:
  - design
maturity: tree
mode: read
publish: false
visibility: private
color-light-background: hsla(50, 25%, 96%, 1)
color-light-foreground: hsl(220, 13%, 34%)
color-light-accent: hsl(220, 92%, 42%)
color-light-border: color-mix(in srgb, var(--color-accent) 15%, transparent)
color-light-subtle: hsl(220, 13%, 50%)
color-light-muted: hsl(220, 13%, 70%)
color-light-link: hsl(220, 92%, 42%)
color-dark-background: hsl(220, 13%, 7.5%)
color-dark-foreground: hsl(220, 14%, 70%)
color-dark-accent: hsl(220, 92%, 80%)
color-dark-border: hsl(220, 13%, 20%)
color-dark-subtle: hsl(220, 14%, 50%)
color-dark-muted: hsl(220, 13%, 30%)
color-dark-link: hsl(220, 93%, 75%)
color-code: color-mix(in srgb, var(--color-foreground) 70%, var(--color-orange) 30%)
font-text: "\"iA Writer Quattro\", system-ui, sans-serif"
font-interface: "\"iA Writer Quattro\", system-ui, sans-serif"
font-header: "\"IBM Plex Serif\", Georgia, serif"
font-weight-header: "500"
font-monospace: "\"IBM Plex Mono\", \"iA Writer Mono\", Menlo, monospace"
prose-width: 43rem
optical-ratio: "1.25"
ratio: "1.25"
density: "1.5"
color-light-shadow-base: color-mix(in srgb, var(--color-accent) 1%, transparent)
---

# Documentation

Registers the Documentation theme.

![[Sample content]]

```css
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

h1 {
  color: var(--color-accent);
}

h2 {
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

/* ── Inline code — blue-tinted chip, warm ink ── */

:not(pre) > code {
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

table {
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

blockquote {
  background: color-mix(in srgb, var(--color-cyan) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-cyan) 30%, transparent);
  border-radius: var(--radius);
  padding: var(--space);
  color: var(--color-foreground);
}

/* ── Rules — the faint blue divider ── */

hr {
  border: 0;
  border-top: 1px solid
    color-mix(in srgb, var(--color-accent) 10%, transparent);
  background: transparent;
}

.doc-card {
  margin-top: 0px !important;
}
```
