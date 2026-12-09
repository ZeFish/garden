---
title: The Craftsman — Design Systems, OKLCH & The Living Workshop
description: The master design system blueprint for Swiss typography, OKLCH color spaces, accessible UI primitives, and real-time in-browser manipulation.
permalink: design/craftsman
order: 0
tags:
  - manual
  - craftsman
  - design
  - typography
  - oklch
  - workshop
type: note
publish: true
---

# The Craftsman — Design Systems, OKLCH & The Living Workshop

Standard rejects the trial-and-error approach of modern web styling. There are no arbitrary margins, no guessing padding values, and no eyeballed color contrasts.

Instead, Standard operates as an **optical and mathematical instrument**. Every dimension, typeface hierarchy, and chromatic ramp derives from three foundational constants:
1. **The Silver Ratio (1.414)** for typographic scale and modular bounding boxes.
2. **The Root Line Height (1rlh)** for vertical rhythm and proportional spacing.
3. **The Perceptually Uniform OKLCH Color Space** for guaranteed AAA contrast across 34 themes.

Coupled with the **in-browser Workshop drawer (<kbd>]</kbd>)**, Standard transforms interface design into a living, tactile craft.

---

## 1. The Optical Manifesto

```mermaid
flowchart LR
  A["1. Silver Ratio (1.414)<br/>Modular Type Scale"] --> B["2. Root Line Height (1rlh)<br/>Vertical Rhythm Cadence"] --> C["3. OKLCH Perceptual Space<br/>Guaranteed AAA Contrast"]
```

1. **No Eyeballed Dimensions**: Every spacing token derives mathematically from a single root line-height unit (`1rlh`). Spacing scales up and down in harmonic musical increments.
2. **Perceptual Uniformity**: In OKLCH, a chroma value of `0.18` has the exact same visual intensity regardless of whether the hue is electric blue or warm ochre. Dark mode is derived mathematically, never hand-patched.
3. **The Living Document**: The design system documents itself live from the active stylesheet. Pressing <kbd>]</kbd> opens the Workshop, allowing you to tweak tokens and watch components re-render instantaneously.

---

## 2. The Living Atelier: The In-Browser Workshop (<kbd>]</kbd>)

<div class="workshop-callout">
  <div class="workshop-callout-header">
    <span class="badge badge-accent">Interactive Testbed</span>
    <span class="shortcut">Shortcut: <kbd>]</kbd></span>
  </div>
  <h4 class="workshop-callout-title">Open the Live Design Workshop</h4>
  <p>You can test this right now without leaving this page. Click below or press the <kbd>]</kbd> key on your keyboard to slide out the live token editor, swap color themes, and inspect the 1rlh baseline grid in real-time.</p>
  <button type="button" class="workshop-callout-btn" data-workshop-toggle>
    <span>🛠️ Launch Workshop Drawer</span>
    <kbd>]</kbd>
  </button>
</div>

Standard features a built-in, zero-dependency design environment directly inside the running application. You never have to leave the browser or recompile CSS to audit layout changes:

```bash
[ (hold)                # Workshop: inspect page without local changes
]                       # Workshop: toggle drawer (open, pin, close)
Shift + Cmd/Ctrl + D    # Toggle debug mode (baseline grid & rhythm overlay)
ESC                     # Close active drawer or modal
```

### Real-Time In-Browser Levers
With the Workshop drawer pinned (<kbd>]</kbd>), you can:
- **Hot-swap Themes**: Cycle instantly through all 34 native OKLCH themes.
- **Tune Spacing Harmonics**: Adjust the root line-height multiplier (`--space`) and observe cards, grids, and typography snap to the new vertical rhythm.
- **Inspect Optical Grids**: Turn on the baseline grid overlay to audit alignment against the 1rlh rhythmic cadence.

---

## 3. The 35 Semantic Primitives (`@stnd/ui`) & 6 Layouts (`@stnd/layout`)

Standard prioritizes a **Vanilla-First** hierarchy: 90% of interfaces can be constructed using semantic HTML tags (`<button>`, `<dialog>`, `<table>`, `<input>`) pre-styled with OKLCH tokens.

For complex interactive behaviors, Standard ships 35 accessible Svelte 5 and Astro primitives:

| Category | Primitives | Role |
| :--- | :--- | :--- |
| **Overlays & Modals** | `<Dialog />`, `<AlertDialog />`, `<Popover />`, `<ContextMenu />`, `<Dropdown />` | Accessible floating surfaces with focus trapping and ESC bindings |
| **Data & Structure** | `<DataTable />`, `<Stat />`, `<Empty />`, `<Tabs />`, `<Accordion />`, `<Tree />` | High-density information display adapting to active theme roles |
| **Inputs & Controls** | `<Combobox />`, `<OtpInput />`, `<Pagination />`, `<Toast />` | Keyboard-first form elements and transient feedback banners |
| **Navigation & Shell** | `<Header />`, `<Footer />`, `<Breadcrumb />`, `<TableOfContents />` | Structural framing for editorial and application pages |

### The 6 Layout Shells (`@stnd/layout`)
- **`Base`**: The foundational HTML5 shell with CSS token injection and theme hydration.
- **`Window`**: Application workspace shell with titlebars and docked rails.
- **`Panel`**: Collapsible sidebar layout with localStorage state preservation.
- **`Encrypted`**: Password-protected vault view for private content notes.
- **`Meta`**: Technical diagnostics and system telemetry dashboard.
- **`StndInit`**: Minimal bootstrapper for embedded micro-apps.

---

## 4. Swiss 12-Column Grid & Spatial Rhythm

Layouts in Standard consume Josef Müller-Brockmann's 12-column Swiss proportional grid. Space is organized horizontally into 12 equal tracks, combined with `.gap-*` rhythmic units:

```html
<div class="grid gap-2">
  <main class="col-8 sm:col-12">Primary Content (66%)</main>
  <aside class="col-4 sm:col-12">Contextual Sidebar (33%)</aside>
</div>
```

### Classic Swiss Proportions
- **`col-6` + `col-6`**: Symmetrical halves (50% / 50%)
- **`col-8` + `col-4`**: Asymmetric reading column and sidebar (66% / 33%)
- **`col-4` &times; 3**: Three-column triptych card gallery (33% each)
- **`col-3` &times; 4**: Four-column metric telemetry bento grid (25% each)

### The Inviolable Spacing Rule
> **Always apply `gap` on the parent container (`.flex` or `.grid`), never `margin` on child elements.** Margins on children create asymmetric edge spacing that breaks outer container boundaries.

---

## 5. The Interactive Studio (`/studio`)

The **Studio** is Standard's dedicated design engineering laboratory, accessible at [`/studio`](/studio):

- **Typography Ladder**: Inspect font sizes from `3xs` to `6xl` live, measured directly from the browser's computed layout engine.
- **Chromatic Chips & Contrast Matrix**: Audit AAA contrast ratios across all 34 OKLCH palettes in both light and dark modes.
- **Spacing Bar Visualizer**: Inspect baseline rhythm increments from `--space-d4` up to `--space-6`.

---

## 6. Where to Go Next

- **[Design Principles](/manual/design)**: Deep dive into the 7 Golden Tokens and modular mathematics.
- **[Live CSS Stylesheets](/manual/reference/styles)**: Exhaustive catalog of all 27 compiled stylesheets.
- **[Vanilla-First UI Patterns](/manual/cookbook/ui-patterns)**: Copy-paste HTML patterns for cards, switches, toolbars, and bento grids.
- **[Interactive Studio](/studio)**: Launch the full-screen visual inspection laboratory.
