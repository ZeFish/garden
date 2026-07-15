---
title: "@stnd/styles"
aliases: []
created: 2026-07-04 23:27
modified: 2026-07-05 19:16
maturity: tree
mode: read
publish: false
status: active
tags:
  - package
  - stnd
theme: kernel
type: package
visibility: private
---

# @[stnd](../README)/styles

> The CSS typography and design system framework for the Standard Ecosystem.

---

This is the CSS. One seed color in, a whole harmonious palette out; one base font size in, a whole readable type scale out. You almost never touch this package directly — it’s on automatically (see `@stnd/modules/styles` in the Gold Standard). You touch it when you want to *change* the numbers behind the look (the golden-ratio scale, the OKLCH color math) rather than a specific theme’s colors (that’s `@stnd/themes`).

**You’re already using it.** Nothing to install or configure for a normal site.

## Overview

`@stnd/styles` is a comprehensive design system based on classical book design, the Golden Ratio, and OKLCH color spaces. It provides structural layout grids, clean typography scales, and automated color themes for all Standard applications with zero configuration.

---

## 1. Mathematical Spacing & Ratios

The system rejects arbitrary pixel coordinates. All spacing, font scaling, and line heights are tied to three mathematical constants:

- **Golden Ratio** ($\phi \approx 1.618$): Governs structural widths, block margins, and main layout columns.
- **Silver Ratio** ($\theta \approx 1.414$): Governs the typographic scale and base vertical rhythm.
- **Halfstep** ($\sqrt{\phi} \approx 1.272$): Square root of the Golden Ratio, used for subheadings, margins, and inline gaps.

---

## 2. Typographic Scale

Standard applies a strict modular font scale to prevent typographic clashes. Body font sizes map to CSS custom properties:

| CSS Variable | Scale Class | Value / Application |
| :--- | :--- | :--- |
| `--scale-8` | `.scale-8` | Large Display Title |
| `--scale-4` | `h1` | Primary Document Header |
| `--scale-2` | `h2` | Subheadings |
| `--scale` | `body` | **Base Body Text ($1\text{rem}$)** |
| `--scale-d2` | `.small`, `small` | Captions, Side Notes |
| `--scale-d3` | `.smaller` | Footnotes |
| `--scale-d4` | `.micro` | Meta Labels, Short Codes |
| `--scale-d5` | `.nano` | Micro-badges |

---

## 3. Spacing Grid (Baseline Rhythm)

Vertical rhythm is managed through a base unit `--space` (usually $1\text{rem}$ / $16\text{px}$). Multiples and fractions are locked:

- **Standard Spacing (Multiples)**:
    - `--space-2`, `--space-4`, `--space-8`, `--space-12`
- **Sub-units (Fractions)**:
    - `--space-half` (0.5x), `--space-third` (0.33x), `--space-d4` (0.25x), `--space-d8` (0.125x)

Elements align to this grid through a strict rule: *the sum of an element’s font-size, line-height, and margins must always be a multiple of `--space`.*

---

## 4. Color System (OKLCH Color Space)

Instead of hardcoding colors, the system generates complete color palettes dynamically. By using OKLCH color mathematics, one seed color generates borders, backgrounds, surfaces, and active states with uniform perceived brightness:

- `--color-accent`: Seed brand highlight color.
- `--color-background` / `--color-foreground`: Automatically calculated base canvas colors.
- `--color-surface`: Card/panel backgrounds.
- `--color-border`: Border colors.
- `--color-success` / `--color-warning` / `--color-error` / `--color-info`: Consistent status indicators.

---

## 5. Layout Modes & Templates

Specialized styling rules load automatically depending on document attributes:

- **Prose Mode** (`.prose`): Restricts reading width to an optimal measure ($\approx 65\text{ch}$) to prevent eye strain.
- **Dark Mode**: Evaluated via system settings (`prefers-color-scheme`) or overridden with the `.theme-dark` class.
- **E-Ink Mode** (`.standard-eink`): Strips out all transforms, blurs, and animations, switching colors to pure high-contrast black and white to prevent ghosting on e-readers.

---

## Integration

In your main SCSS stylesheet or Astro entry point:

```scss
// Load standard variables and layouts
@use "@stnd/styles/standard.scss";
```

> Most apps never need this — the Gold Standard `@stnd/modules/styles` module injects the stylesheet automatically. Import it manually only when composing your own SCSS entry point.

### Style Files Anatomy
- `standard.scss`: Framework index.
- `_standard-01-token.scss`: Variable dictionary.
- `_standard-02-color.scss`: Color space equations.
- `_standard-03-typography.scss`: Typography stacks.
- `_standard-06-prose.scss`: Prose limits and vertical alignments.
- `_standard-11-forms.scss`: Field components.
- `_standard-32-eink.scss`: High-contrast rules.

---

## Notes / Observations

*(jot down anything noticed here — quirks, gotchas, ideas)*

### Audit log (2026-07-14 → ongoing)

File-by-file pass, adding WHY-comments and checking for cascade/scope bugs. Fixed vs. flagged-only noted per item.

**Fixed:**
- **`$stnd-scope: ":root, body"` silently blocked frontmatter overrides.**
  A token declared on both `:root` and `body` always resolves to `body`'s   own copy for anything read by a non-inherited property at-or-below   `<body>` (its own `max-width`/`padding`) — inheritance never kicks in   because `body` already has an explicit declaration. Any `:root`-only   override (exactly what a note's frontmatter `inlineStyle` produces) was   silently ineffective for `--body-max-width`, `--line-width`,   `--gap-body`/`--gap-header`/`--gap-footer`. Root cause fixed at the   scope itself (`$stnd-scope` → `:root`-only) rather than patched   per-token. Caught via a live production repro on francisfontaine.com.
- **`$stnd-scope` vs `$stnd-theme-scope`** — two SCSS variables, always set
  to the identical selector in every build config (`:root` on web,   `body.stnd-theme` in Obsidian) since the fix above. Pure redundancy —   consolidated to one (`$stnd-theme-scope`, the more widely-used name).
- **`$elements-boxed`** (`_standard-00-variables.scss`) — defined, never
  consumed anywhere. Deleted.
- **Duplicate `--ease-aggressive`** — identical value declared twice in
  `_standard-01-token.scss`. Deleted the redundant copy.
- **`$mobile` docblock drift** — comment claimed `480px`, actual value is
  `600px` (confirmed correct). Comment fixed to match code.
- **`obsidian.scss` docblock drift** — claimed tokens live "inside :root";
  actually scoped to `body.stnd-theme` (deliberately, for namespacing in   Obsidian's shared window). Comment corrected.
- **`body`'s own dead `--max-width` fallback** (`_standard-07-base.scss`)
  — `max-width: var(--body-max-width, var(--max-width))`, left over from   *my own* `--max-width` removal earlier this session (missed this one   file at the time). `--body-max-width` always has a value, so the   fallback never fired — harmless, but stale. Now matches `.prose`'s   equivalent rule (`var(--body-max-width)`, no fallback).
- **Garbled leftover comment** (`_standard-07-base.scss`) — a `[id]`
  block's comment repeated the same incomplete CSS fragment   (`background: var(--color-surface-highest);`) four times, pure noise.   Replaced with an actual explanation of what `scroll-margin-top` there   is for (keeps anchor-linked headings clear of the sticky header).
- **`.negate-body-padding*` docblock described a nonexistent API**
  (`_standard-07-base.scss`) — those three class names, and the usage   example, don't match the real implementation (`.no-body-margin`, and   far more restrictive: only `<footer>`/`<header>` that are direct   children of `<body>` and first/last-of-type). Neither name is used   anywhere in `apps/` today, so nothing broke in practice, but the docs   would have misled whoever reached for it next. Rewrote to match reality.
- **Duplicate identical `font-family` on `select`** (`_standard-11-forms.scss`)
  — same line twice, zero behavior difference either way. Removed one.
- **Stale file reference** (`_standard-12-code.scss`) — comment pointed to
  `standard-98-utilities.scss`, which doesn't exist; real file is   `_standard-50-utilities.scss`. Corrected.
- **`.bg-surface` defined three times, identically** (`_standard-50-utilities.scss`) — same declaration, zero behavior difference. Consolidated to one; verified the computed color is unchanged.

**Flagged, not fixed (needs a decision, not obviously safe to auto-fix):**
- **`--font-header-line-height` is a dead token** (`_standard-03-typography.scss`).
  It's a real, registered frontmatter token (`theme-tokens.js:51`) and h1/h2/h3   read it — but a second rule further down (`@include grid-line-height(...)`)   resets line-height with `!important` on every heading level, using a   hardcoded per-level ratio that never references the token. A note   setting `font-header-line-height` in frontmatter currently sees no   change, on any heading, ever. Not obvious which one *should* win.
- **`.font-interface` defined twice** (`_standard-03-typography.scss`) —
  second copy hardcodes `font-size: 12px`, silently overriding the first   copy's token-driven `--size-xs`.
- **`--color-purple`/`-pink`/`-brown` never switch to dark mode**
  (`_standard-02-color.scss`) — every other hue gets reassigned to its   `--color-dark-*` counterpart in the `prefers-color-scheme: dark` and   `[data-color-mode="dark"]` blocks; these three don't, even though the   dark variants are fully computed and just sitting unused. Same gap in   the non-OKLCH fallback block (Stage 8) — those three have no fallback   hex at all, old browsers, so they'd be fully unset there.
- **`--border` declared twice, same block** (`_standard-02-color.scss`) —
  `0 solid transparent` then `none` four lines later; the first is dead.
- **`--shadow` repeats `--shadow-ambient` twice** (`_standard-02-color.scss`)
  — breaks the otherwise-clean `--shadow-lg`/`--shadow-xl` progressive   pattern (each adds one more distinct layer). Looks like a copy-paste   duplicate, not an intentional doubled-opacity stack.
- **`.grid.compact`/`.grid.relaxed` defined twice, second copy dead**
  (`_standard-04-grid.scss`) — the live pair (~line 95) sets `--gap`   (the property `column-gap`/`row-gap` actually reads); a second pair   further down sets `--grid-gap`, which is never read anywhere in   `packages/styles`. Looks like a `--gap`/`--grid-gap` rename that only   got applied to one copy. Also fixed a docblock I'd written earlier this   session citing the dead copy's values (`--leading`/`--space-2`) instead   of the live ones (`--trim`/`--space`) — my own mistake, corrected.
- **`[class^="grid-"]`/`[class^="grid"]`/`[class|="grid"]` are attribute
  selectors, not class selectors** (`_standard-04-grid.scss`, several   spots) — they only match when "grid"/"grid-N" is the *first* class   listed in the element's `class` attribute; `class="grid-12 foo"` matches,   `class="foo grid-12"` does not. Confirmed with real markup:   `apps/stnd.build/modules/core/routes/index.astro` uses   `class="cover grid-12"` — the `min-width:0`/child-margin-reset rules   riding on these selectors silently don't apply there. The numbered   `.grid-N` class rule itself is unaffected (real class selector).
- **`.rhythm`'s base 1x-spacing rule has no `>` combinator; every other
  rule in the same block does** (`_standard-05-rhythm.scss`) — applies at   any nesting depth instead of direct children only. Possibly intentional,   possibly a missing `>`. Also documented (not a bug, just non-obvious):   every selector in this block is `:where()`-wrapped for zero specificity,   so which rule wins when several match the same element is decided purely   by source order — reordering this file would silently change behavior.
- **`.mycelial-graft` styling is fully broken** (`_standard-06-prose.scss`)
  — references `--color-text-muted`, `--color-primary`, `--color-surface-hover`,   none of which are defined anywhere in the framework (real tokens are   `--color-muted`/`--color-accent`; no "-hover" surface variant exists at   all). Border color and the entire `:hover` state currently render as   nothing. The same undefined `--color-primary` also leaks into   `packages/themes/forest/forest.scss`, and `--color-surface-hover` into   `apps/stnd.gd`'s `LoginView.svelte` — not isolated to this one file.
- **Stale comment describing a selector that doesn't exist**
  (`_standard-06-prose.scss` ~line 206) — references a `> h1:first-child`   rule; grepped, it's not anywhere in `packages/styles`. Whatever behavior   it once described isn't happening via this mechanism today.
- **Mobile header padding-negation sets the wrong property**
  (`_standard-07-base.scss`) — `body > header.no-body-margin:first-of-type`'s   desktop rule is `margin-block-start`; its mobile override sets   `margin-block-end` instead (the symmetric footer block does this   correctly — same property both times). Net effect: at mobile,   `margin-block-start` never picks up the mobile `--gap-body-mobile`   value, and an unintended negative bottom margin appears that isn't   there on desktop. Reads like a copy-paste typo.
- **Duplicate `padding` on `.image-zoom-overlay`**
  (`_standard-08-media.scss`) — `--gap-body` then `--space-4` four lines   later; the second always wins, first is dead.
- **Hardcoded `768px`** (`_standard-08-media.scss`) instead of `#{$small}`
  (same value, the shared breakpoint variable used everywhere else) —   coincidentally in sync today, would silently drift if `$small` changed.
- **`--base-gap` is dead everywhere** — set in 5 places across
  `_standard-09-lists.scss` and `_standard-50-utilities.scss`, read   nowhere (`var(--base-gap)` doesn't appear anywhere in `packages/styles`).
- **`.compact`/`.relaxed` are unnamespaced and collide across 3 files**
  — bare classes, separately (and differently) defined in   `_standard-09-lists.scss` (list-item spacing) and   `_standard-50-utilities.scss` (general utility); `_standard-04-grid.scss`'s   versions are qualified (`.grid.compact`) so those don't collide, but the   bare ones do — any element with `class="compact"` containing `<li>`   children gets both rule sets whether that's wanted or not.
- **`.display-flex` isn't a real class** (`_standard-09-lists.scss`) —
  the actual flex utility is `.flex`. This list-spacing override rule   only ever fires via its inline-`style` fallback check, never via a   class, since nothing in the framework applies `.display-flex`.
- **Invalid CSS: `min-height: var(--line-height)`**
  (`_standard-10-tables.scss`) — `min-height` requires a length;   `--line-height` is always a unitless multiplier (e.g. `1.414`).   Browsers silently drop invalid declarations, so this currently does   nothing. Probably meant to guarantee a minimum row height.
- **`--color-on-cce` is an undefined typo** (`_standard-11-forms.scss`,
  the range-switch's `:checked:hover` thumb) — almost certainly meant   `--color-on-accent` (the real token, used correctly elsewhere in the   same file). Invalid `var()` drops the declaration entirely, even with   `!important`, so the thumb just keeps its non-hover checked color.
- **"THE FILL MAGIC" range-slider gradient is completely dead**
  (`_standard-11-forms.scss`) — an elaborate comment describes a   `--slider-value`-driven fill gradient, then the very next line   overrides `background` with a flat color, unconditionally. The effect   has never rendered. **Meta-note**: this is now the 6th instance in this   audit of the exact same shape — an elaborate/intentional rule silently   killed by a duplicate declaration placed right after it   (`--ease-aggressive`, `--border`, `--shadow`, `.grid.compact`/`.relaxed`,   `.image-zoom-overlay` padding, now this). Worth treating as a known   recurring pattern in this codebase, not five-plus unrelated one-offs —   whoever wrote these may have a habit of prototyping a value, then   "finalizing" it by adding a new declaration below instead of editing   the original.
- **Pointless `@each $type` badge loop** (`_standard-13-components.scss`)
  — generates `.badge.secondary { @extend .badge; }` etc. for all 5   `$types`, but an element matching `.badge.secondary` already matches   plain `.badge` by nesting/cascade, so this changes nothing about the   compiled output — just adds redundant selectors to `.badge`'s own rule.   The real variant styling (4 of the 5 `$types`) is hand-written   separately, further down the same file. Even the loop's own comment   ("create .badge-outline, .badge-ghost") doesn't match what it actually   generates (`.badge.outline`, nested — not a hyphenated standalone   class). Reads like leftover scaffolding.
- **`--alert-border-color` is undefined** (`_standard-13-components.scss`,
  `.alert-action`) — `.alert`'s real token is `--color-alert`. The   docblock claims this "inherits the alert's color"; it currently doesn't   — invalid `var()` falls through to default inherited color instead.
- **Grain/noise SVG comment described parameter values matching neither
  data URI** (`_standard-14-analog.scss`) — claimed `baseFrequency='0.6'`   and `opacity='0.05'`; actual values are `5` and `0.4` respectively   (both rects have `opacity=1` — the real `0.05`/`0.15` figures are the   separate `--effect-opacity` CSS token, not the SVG). Comment corrected.
- **Hardcoded `z-index: 9999`** (`_standard-14-analog.scss`, the grain
  overlay) instead of a `--z-*` token — coincidentally identical to   `--z-image-zoom`, so the two compete for the same stacking layer.   Harmless today (`pointer-events: none`), just not expressed as a token.

- **High-contrast and e-ink modes hide the wrong pseudo-element** (`_standard-30-contrast.scss`, `_standard-32-eink.scss`) — both try to strip the decorative grain overlay via `body::before, body::after { display: none; }`, but the actual overlay lives on `html::after` (`_standard-14-analog.scss`). Neither rule matches anything. `_standard-31-print.scss`'s equivalent rule gets it right (includes `html::after`) — so this is 2-out-of-3, not systemic.
- **`--body-padding` is dead** (`_standard-31-print.scss`) — set for print mode, never read anywhere; body's real padding comes from `--gap-body`/`--gap-header`/`--gap-footer`, none of which print mode overrides. Printed pages keep normal screen padding.
- **E-ink's shadow-to-border rule doesn't reach real buttons or images** (`_standard-32-eink.scss`) — targets `.card, .button, .image`; `.card` is real, but the framework's actual button/image selectors are `:where(button)`/`a.btn` and bare `img`. The section's own comment says shadows "look like dirty smudges on e-ink" — that's exactly what stays on every real button and image today.
- **`--text-accent` is undefined** (`_standard-32-eink.scss`, `.cm-cursor`) — real token is `--color-accent`. The CodeMirror caret color override silently does nothing.
- **`_standard-32-eink.scss` is missing `@use "standard-00-variables" as *;`** — the only partial in the package without it, yet it references `$stnd-theme-scope`. Verified this actually compiles fine in the real build (dev server, zero errors) — not broken today, but relies on some implicit resolution I couldn't pin down (no `additionalData`-style global prelude found in the Astro/Vite config). Every other file is self-contained; this one isn't. Cheap to add the same `@use` line for consistency even though nothing is currently failing.
- **`.line-s`/`.line-l` reference undefined tokens** (`_standard-50-utilities.scss`) — real names are `--line-width-sm`/`--line-width-lg`. Same typo repeats at `.columns-auto`'s `column-width`. Currently apply no max-width at all.
- **`.purple`/`.pink`/`.bg-purple`/`.bg-pink` all resolve to `--color-magenta`** (`_standard-50-utilities.scss`) — `--color-purple` and `--color-pink` are real, separately-computed tokens (hue+270°/+350° vs magenta's +300°, see the batch 2 dark-mode finding above). Right now `.purple` and `.pink` render as the identical color as each other, and neither is the color its name implies.
- **`--space-block-gap`/`--space-gap` are undefined** (`_standard-50-utilities.scss`, the `@supports not (display: grid)` rhythm fallback) — moot in practice since Grid has been universal since 2020, but the fallback's own math doesn't work either way.
- **`[class|="columns"].compact`/`.relaxed`** (`_standard-50-utilities.scss`) — same attribute-selector class-order footgun as `_standard-04-grid.scss`'s `[class^="grid-"]` (batch 3). Lower stakes here: `.columns-gap-compact`/`.columns-gap-wide` are real, order-independent equivalents sitting right next to it.
- **`--color-msg` is dead** — set by `.success`/`.warning`/`.error`/`.info`, read nowhere. Same shape as `--base-gap` and `--grid-gap`, found earlier in this audit.
- **Naming collision, not a bug**: the `generate-scale` mixin's `"trim"`/`"leading"` scale keys (feeding `.mt-trim`, `.p-leading`, etc.) use `--size-2xs`/`--size-xs` — not the real `--trim`/`--leading` rhythm tokens that happen to share the same words. `.mt-trim` does not use `--trim`.
- **`--z-tooltip` and `--gap-grid` are both undefined** (`_standard-99-debug.scss`) — real tokens are `--z-dropdown` (closest z-index level) and `--gap-grid-img` (a different, unrelated gap). The invalid `--gap-grid` sits inside a `calc()` powering the grid debug overlay's own column-width math, so the overlay — a tool meant to help debugging — doesn't actually render its columns correctly.
- **`--z-launher` is a typo** (`_standard-01-token.scss`, found while auditing debug.scss's z-index usage) — missing the "c" from "launcher". Not just cosmetic: nothing references it under either spelling, so it's fully dead on top of being misspelled.

**Where the mechanism is real but the hook is currently unused:**
- `--corner` (theme override for `--radius`) — documented, no theme sets
  it yet. Not dead, just unclaimed.

### How to keep this going

Batches (see `packages/styles/*.scss`, foundation → layout → elements → components → modes → utilities): work through in dependency order, add WHY-comments for anything non-obvious, append findings above as they surface. Ask before silently fixing anything with real blast radius; docblock drift / dead code / pure redundancy are safe to just fix inline.

**Gotcha for whoever writes the comments**: Sass block comments (`/* */`) are interpolation-aware — `#{$i}` (or any `#{...}`) written literally inside a comment, describing a `@for` loop's output, gets evaluated as real Sass and breaks the build with "Undefined variable" if that variable isn't in scope at the comment's location. Learned this the hard way auditing `_standard-04-grid.scss` (2026-07-14) — write `.grid-N`, not `.grid-#{$i}`, when a comment needs to describe generated class names.

## Todo

- [x] **CSS framework audit / cleanup** *(completed 2026-07-14 — all 8 batches, foundation through utilities/debug — see Audit log above. ~15 items fixed inline (dead code, docblock drift, pure redundancy, zero behavior risk), ~36 flagged awaiting a decision (real behavior changes, mostly undefined/typo'd custom properties and a recurring "duplicate declaration silently kills the first" authoring pattern). Every edit verified against a running dev server; nothing here changed the site's actual rendered output except the two root-cause bugs fixed early on (the `:root, body` scope bug and its `--max-width` cleanup).)*
- [ ] Feeds into the future theme creation/editing UX (see `@stnd/themes` Todo) — that UX will need to expose these tokens live.

---

## 🔗 Liens & Normes

Ce paquet de styles implémente la charte visuelle et les tokens de l’écosystème Standard. Pour plus de détails sur les spécifications graphiques et de code, consultez :
- **Architecture Système** : [4.1 Architecture](../../apps/stnd.build/modules/manual/content/4-system/4.1-architecture.md)
- **Principes de Code** : [4.2 Code Standards](../../apps/stnd.build/modules/manual/content/4-system/4.2-code-standards.md)
- **Normes de Documentation** : [4.9 Normes README](../../apps/stnd.build/modules/manual/content/4-system/4.9-readme-standard.md)
- **Le Standard** : [packages/README.md](../README.md)
- **Charte Graphique** : [3.1 Color System](../../apps/stnd.build/modules/manual/content/3-graphics/3.1-color-system.md) et [3.2 Typography](../../apps/stnd.build/modules/manual/content/3-graphics/3.2-typography-and-typefaces.md)
