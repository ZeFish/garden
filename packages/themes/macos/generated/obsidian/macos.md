---
aliases: []
created: 2026-10-04 21:56
modified: 2026-11-03 15:19
cssclasses: []
maturity: sprout
mode: read
publish: false
tags:
  - design
theme: macos
type: theme
visibility: private
snippet: false
---

![[Sample content]]

```css
body.stnd-adapter[data-stnd-theme="macos"] {
    /* ─── Design tokens (macOS) ───────────────────────────── */
    --color-light-background: #ececec;
    --color-light-foreground: #1d1d1f;
    --color-light-border: rgba(0, 0, 0, 0.12);
    --color-light-accent: #007aff;
    --color-light-red: #ff3b30;
    --color-light-orange: #ff9500;
    --color-light-yellow: #ffcc00;
    --color-light-green: #34c759;
    --color-light-cyan: #32ade6;
    --color-light-blue: #007aff;
    --color-light-purple: #af52de;
    --color-light-pink: #ff2d55;
    --color-dark-background: #1e1e1e;
    --color-dark-foreground: #f5f5f7;
    --color-dark-border: rgba(255, 255, 255, 0.12);
    --color-dark-accent: #0a84ff;
    --color-dark-red: #ff453a;
    --color-dark-orange: #ff9f0a;
    --color-dark-yellow: #ffd60a;
    --color-dark-green: #30d158;
    --color-dark-cyan: #64d2ff;
    --color-dark-blue: #0a84ff;
    --color-dark-purple: #bf5af2;
    --color-dark-pink: #ff375f;
    --font-text: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, sans-serif;
    --font-header: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro", system-ui, sans-serif;
    --font-monospace: "SF Mono", ui-monospace, Menlo, Monaco, monospace;
    --font-interface: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro", system-ui, sans-serif;
    --font-serif: "New York", -apple-system-ui-serif, Georgia, serif;
    --ratio: 1.333;
    --density: 1.25;
    --reading-width: 45rem;
    --radius: 6px;
}

@include meta.load-css("./macos-dynamic");

body.stnd-adapter[data-stnd-theme="macos"] {
  /* Motion */
  --duration-instant: 120ms;
  --duration-fast: 150ms;
  --duration-standard: 180ms;
  --duration-slow: 300ms;

  /* Native typography */
  font-family: var(--font-text);
  -webkit-font-smoothing: antialiased;

  :is(:is(.markdown-reading-view h1, .HyperMD-header-1, .inline-title, .reveal h1, .slides h1), :is(.markdown-reading-view h2, .HyperMD-header-2, .reveal h2, .slides h2), :is(.markdown-reading-view h3, .HyperMD-header-3, .reveal h3, .slides h3), :is(.markdown-reading-view h4, .HyperMD-header-4, .reveal h4, .slides h4), :is(.markdown-reading-view h5, .HyperMD-header-5, .reveal h5, .slides h5), :is(.markdown-reading-view h6, .HyperMD-header-6, .reveal h6, .slides h6)) {
    font-family: var(--font-header);
    font-weight: 600;
    letter-spacing: -0.015em;
  }

  :is(code, .cm-inline-code):not(:is(.markdown-reading-view pre, .markdown-rendered pre, .markdown-preview-view pre, .cm-embed-block:has(pre), .reveal pre, .slides pre) :is(code, .cm-inline-code)) {
    font-family: var(--font-monospace);
    font-size: 0.9em;
    padding: 0.15em 0.35em;
    border-radius: var(--radius-sm);
    background: color-mix(in srgb, var(--color-foreground) 8%, transparent);
  }
}

/* The window's own edge: a hairline just inside the native frame, following its
   corner radius. Drawn above everything and never catches a click. Every window carries it
   except the transparent import HUD (`.panel-wrapper`), which is rounded on its own. */
html:not(:has(.panel-wrapper))::after {
  content: "";
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  border-radius: var(--window-radius);
  box-shadow: var(--panel-edge);
  pointer-events: none;
}

/* Application primitives that are specific to the macOS window (the shape of
   `.panel`, `.list`, `.item` and `.divider` lives in the framework:
   packages/styles/_standard-15-application.scss). */

.is-dragging {
  opacity: 0.4;
}

[aria-disabled="true"]:not(.item, button, a, input, select, textarea) {
  opacity: 0.5;
}

.is-drop-target {
  background: color-mix(in srgb, var(--color-accent) 18%, transparent);
  box-shadow: inset 0 0 0 var(--stroke-width) var(--color-accent);
}

[data-reveal] {
  opacity: 0;
  transition: opacity var(--duration-fast) var(--ease-soft);
}

[data-reveal-host]:is(:hover, :focus-within) [data-reveal],
[data-reveal]:is(:hover, :focus-visible) {
  opacity: 1;
}

.card.flush {
  padding: 0;
  overflow: hidden;
}

.hud {
  display: inline-flex;
  align-items: center;
  gap: var(--space-d2);
  padding: var(--space-d4) var(--space-d2);
  border-radius: 999px;
  background: color-mix(in srgb, var(--color-surface-raised) 88%, transparent);
  backdrop-filter: blur(20px) var(--filter-blur);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: var(--shadow-raised);
  color: var(--color-foreground);
  font-size: var(--scale-d2);
  white-space: nowrap;

  &.panel {
    display: flex;
    border-radius: var(--radius-lg);
    white-space: normal;
  }
}

.muted {
  color: var(--color-muted);
}

.fine {
  font-size: var(--scale-d2);
  color: var(--color-muted);
}

.window-controls-zone {
  position: fixed;
  top: 0;
  left: 0;
  padding: var(--space) var(--space) calc(var(--space-d4) * 6) var(--space);
  z-index: 100;
  display: inline-flex;
}

.window-controls {
  display: flex;
  gap: 8px;

  > button {
    all: unset;
    box-sizing: border-box;
    position: relative;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    cursor: default;
    background: var(--color-foreground);
    opacity: 0.35;
    transition:
      opacity var(--duration-instant) var(--ease-soft),
      background-color var(--duration-instant) var(--ease-soft);
  }

  &:has(> button:hover) > button {
    opacity: 1;

    &::after {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: rgb(0 0 0 / 55%);
      font-family: sans-serif;
      font-size: 8px;
      font-weight: 700;
      line-height: 1;
    }
  }

  &:has(> button:hover) > .window-close {
    background: #ff5f57;
    &::after { content: "×"; }
  }
  &:has(> button:hover) > .window-minimize {
    background: #febc2e;
    &::after { content: "−"; }
  }
  &:has(> button:hover) > .window-zoom {
    background: #28c840;
    &::after { content: "+"; }
  }
}

/* App image zoom behavior override */
img,
img:not([data-no-zoom]) {
  cursor: inherit !important;
}

html img:active,
html:not(.js-image-zoom-enabled) img:active {
  position: static !important;
  z-index: auto !important;
  transform: none !important;
  max-height: none !important;
  max-width: none !important;
  margin: 0 !important;
  top: auto !important;
  left: auto !important;
  cursor: inherit !important;
}

html:has(img:active)::before,
html:not(.js-image-zoom-enabled):has(img:active)::before {
  display: none !important;
  content: none !important;
}
```
