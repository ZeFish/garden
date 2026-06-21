---
title: "@stnd/ui"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/ui

Shared UI components for the Standard Ecosystem.

## Overview

`@stnd/ui` provides a collection of reusable, accessible, and high-quality UI components built for Astro and Svelte 5. These components are designed to work seamlessly with `@stnd/styles` and follow the Standard design principles.

## 🏛 The Philosophy: CSS First, Components Second

Standard is built on the philosophy of keeping the codebase as clean, fast, and static as possible. Before importing a component from `@stnd/ui`, ask yourself: **Can this be done with just HTML and `@stnd/styles`?**

Many UI elements you see in the Playground (like Buttons, Badges, Cards, and Inputs) are **not components**. They are simple CSS classes applied to standard HTML elements. 

**Why?**
- Zero JavaScript overhead.
- Perfect semantic HTML.
- Maximum flexibility without passing dozens of props.

### Example: Buttons & Badges (CSS Only)
You do not need a `<Button>` or `<Badge>` component. Just use the global classes provided by `@stnd/styles`:

```html
<!-- Primary Button -->
<button class="btn">Save Changes</button>

<!-- Ghost Button -->
<button class="btn ghost">Cancel</button>

<!-- Success Badge -->
<span class="badge success">Active</span>
```

### When to use `@stnd/ui` Components?
You should only import components from this package when you need:
1. **Complex interactivity** (e.g., `Dropdown`, `ContextMenu`).
2. **State management** (e.g., `DialogManager`, `ComboBox`).
3. **Advanced Accessibility / ARIA management** (e.g., `Accordion`).
4. **SVG/Asset resolution** (e.g., `Icon`, `Lottie`).

---

## 🧩 Component API Reference

### Astro Components (Zero JS)

#### `<Icon />`
Resolves and inlines SVG icons at build time.
- `icon` (string): The icon prefix and name (e.g., `ph:house`) or a short token (e.g., `search`).
- `width` (string): Defaults to `1.2em`.
- `height` (string): Defaults to `1.2em`.

#### `<Lottie />`
Renders an animated Lottie JSON file.
- `name` (string): The name of the animation file in `/lottie/` (e.g., `loading-line`).
- `loop` (boolean): Whether the animation should loop. Defaults to `true`.

#### `<Accordion />`
Accessible, collapsible content sections.
- `open` (boolean): Sets the initial open state.

---

### Svelte 5 Components (Hydrated)

#### `<Alert />`
Semantic feedback banners.
- `class` (string): The semantic intent: `success`, `warning`, `error`, `info`. (Defaults to accent color).
- `title` (string): Optional bold title.
- `icon` (string): Optional string icon (e.g., `✓`, `⚠`).

```svelte
<Alert class="warning" title="Watch out!" icon="⚠">
  This action cannot be undone.
</Alert>
```

#### `<Dropdown />`
Accessible, keyboard-navigable dropdown menus.
- `align` (string): Alignment of the menu (`start`, `center`, `end`). Defaults to `start`.
- **Slots**: `trigger` (the button that opens the menu), `default` (the menu items).

**Related Sub-components**:
- `<DropdownItem icon="ph:user" shortcut="⌘P">Profile</DropdownItem>`
- `<DropdownLabel label="My Account" />`
- `<DropdownSeparator />`

#### `<ContextMenu />`
Viewport-aware right-click menus.
- **Slots**: `default` (the area that triggers the menu on right-click), `content` (the menu items).

---

## 🚨 Dialog Manager

The `DialogManager` allows you to trigger accessible confirmation dialogs programmatically from any script using a simple Promise-based API. This prevents littering your DOM with hidden modal HTML.

### 1. Mount the Manager
Ensure `<DialogManagerComponent client:load />` is mounted once in your root layout (Standard does this by default).

### 2. Call the API
```javascript
import { confirm } from "@stnd/ui/dialog.js";

const isConfirmed = await confirm({
  title: "Delete this item?",
  description: "This action cannot be undone. Are you sure?",
  confirmLabel: "Yes, Delete",
  cancelLabel: "Cancel",
  intent: "danger" // "neutral" | "danger"
});

if (isConfirmed) {
  // Proceed with deletion
}
```
