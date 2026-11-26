---
aliases: []
created: 2026-11-23 23:30
modified: 2026-11-23 23:30
mode: read
publish: false
tags: []
theme: maker
type: spec
visibility: private
---

# Unified Reveal Workspace Design Spec

## Overview

Reveal replaces the split Cull/Develop mode architecture (`CullWorkspace` vs `DevelopWorkspace` + `FullscreenViewer` + detached `dev-panel` window) with a single permanent, mode-free workspace (`src/routes/RevealWorkspace.svelte`). Rather than switching between separate screens, the workspace exposes orthogonal axes that add, hide, zoom, or float chrome around the active center stage.

## Orthogonal Workspace Axes

| Axis | Type | Default | Trigger | Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `stage` | `"grid" \| "photo" \| "story"` | `"grid"` | `Space`, `G`, `S`, `Esc`, zoom-to-1 | Selects what fills the center stage: multi-column `PhotoGrid` (`2..12` columns), single framed `DevelopView`, or `StoryView`. |
| `leftSidebar` | `boolean` | `true` | `B`, rail button | Toggles the `224px` folder/album/filter sidebar on the left edge. Never touched by `D`. |
| `rightSidebar` | `boolean` | `false` | `D`, rail button | Toggles the `22rem` `DevelopPanel` on the right edge without changing zoom/stage. Temporarily suspended in `"story"` stage and restored when returning from `"story"` if it was open. |
| `fullscreen` | `boolean` | `false` | `F`, macOS fullscreen button / `Esc` | Enters or exits macOS native fullscreen via `set_simple_fullscreen`, synchronized back on external window events. |
| `focus` | `boolean` | `false` | `O` | Toggles the macOS dimmed/focus backdrop behind the app window. |

## Core Behavioral Laws

### 1. Floating Sidebars in Fullscreen

When `fullscreen === false`, open sidebars sit inline as flex columns beside the center stage (`224px` left, `22rem` right). When `fullscreen === true`, the center stage expands to fill `100vw × 100vh`, and any open sidebars remain at their exact widths and screen edges as floating translucent panels (`position: fixed; z-index: var(--z-palette)`) rendered over the photos.

### 2. Top Rail & Traffic Lights (`CullTopRail` / `WindowControls`)

In windowed Grid (`stage === "grid" && !fullscreen`), `CullTopRail` renders fixed across the top edge and includes a right-sidebar toggle button (`⇧D`) next to the view controls. In `"photo"` stage or `fullscreen === true`, the rail auto-hides flush at the top edge and slides into view when hovering or focusing near the top bar, using left/right horizontal offsets so it never collides with floating sidebars. In `"story"` stage, the rail stays in flow. `WindowControls` auto-hides when viewing a single photo with no visible left sidebar and hides in fullscreen.

### 3. Orthogonal `B` / `D` Sidebars

Pressing `B` toggles `leftSidebar` and pressing `D` (or clicking the top-rail Develop toggle) toggles `rightSidebar` symmetrically, without changing the active zoom level or `stage` in either `"grid"` or `"photo"` views (except when `"story"` is active, where `rightSidebar` stays suspended until returning from `"story"`).

### 4. Grid Zoom & Single-Photo Framing

Grid column counts span `2..12` columns (legacy saved `cols === 1` migrates to `2`). Bare `=` / `-` keys strictly drive grid zoom: zooming in past `2` columns enters `stage = "photo"`, and zooming out from `"photo"` restores the remembered grid column count (`2..12`). Within `"photo"` stage, `⌘=` / `⌘-` / `⌘0` adjusts `developPhotoPercent` (`40..200%`), while `Z` / `⇧Z` cycles `frame -> fill -> actual`. Clicking `1` in the layout popover selects `stage = "photo"`.

### 5. Live Develop Inspection in Grid

When `rightSidebar` is open during `stage === "grid"`, moving selection runs a lightweight `inspectPhoto` (`load_sidecar` + `default_recipe` + EXIF) debounced around `120ms` without decoding an upfront preview or changing `set_thumb_priority`, keeping 6-thread grid thumbnailing fast. Editing any slider, preset, or crop control sets `sidecarLoading = false`, renders through the existing `developRunner`, updates the active `PhotoCell` live via `livePreviewPath` / `livePreviewUrl`, and computes scopes from Rapid `ImageData` or same-origin blob URLs. `⌘Z` / `⇧⌘Z` undo/redo works whenever `photoPath && recipe` is loaded. Switching from `"grid"` to `"photo"` while on the Crop tab triggers a rerender with `apply_crop: false` and displays `CropOverlay`; switching back to `"grid"` triggers `apply_crop: true`. `PresetTab` thumbnails only generate when the tab is active, debounced `250ms`.

### 6. Multi-Selection Export & Fullscreen Keyboard Navigation

Export actions (`R`, `⌘L`, Export tab, Export menu) act on all selected photos when `selection.paths.size > 1`, otherwise exporting the active photo with its live in-memory recipe. Inside `fullscreen`, `Space` toggles `grid ↔ photo` and `G` returns to `grid` without leaving fullscreen; `Esc` steps back from `photo` / `story` to `grid` first, and exits fullscreen on a second `Esc`. `ArrowUp` / `ArrowDown` nudges `lastEditedKey` only when `stage === "photo" && rightSidebar`; in `"photo"` with `rightSidebar === false`, `ArrowUp` / `ArrowDown` steps selection `±1`.

### 7. Detached Panel Retirement

Frontend support for the separate `dev-panel` Tauri sub-window (`src/routes/dev-panel/`, `paletteController`, `paletteManager`, `palettePlacement`, `devPanelBridge`, `devPanelMirror`, `dockedPanel`) is removed for now while keeping `src-tauri/` Rust code untouched until floating sidebars are validated in daily use.
