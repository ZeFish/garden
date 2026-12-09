---
title: Duplicate Keyboard Shortcut
aliases: []
created: 2026-06-20 14:03
modified: 2026-08-10T12:14:48.996Z
mode: read
permalink: diagnostic/duplicate-shortcut
publish: true
tags:
  - manual
theme:
type: note
visibility: public
garden-url: https://francisfontaine.com/5-reference/duplicate-shortcut
garden-short: https://stnd.gd/v5L5UP
---

# Duplicate Keyboard Shortcut Detected

> **Error:** `[Keyboard] ⚠ Duplicate keyboard shortcut registered: shortcut-id`

## The Problem

An attempt was made to register a keyboard shortcut with an ID that is already in use by another shortcut.

## The Why

Keyboard shortcuts must have unique IDs to:

1. **Prevent Conflicts:** Avoid multiple actions firing for the same key combination.
2. **Enable Cleanup:** Provide a reliable way to unregister a specific shortcut when a component unmounts.
3. **HMR Stability:** Ensure that during development (Hot Module Replacement), shortcuts are cleaned up and re-registered correctly instead of piling up and causing unexpected behavior.

## The Solution

### 1. Unique IDs

Ensure every shortcut you register has a unique `id` property:

```javascript
registerShortcut({
  key: "k",
  meta: true,
  id: "my-unique-feature-toggle",
  action: () => { ... }
});
```

### 2. Proper Cleanup (Svelte)

If you register a shortcut inside a component’s lifecycle (like `onMount` or `$effect`), you **must** unregister it when the component is destroyed. The `registerShortcut` function returns a cleanup function for this purpose.

```javascript
onMount(() => {
  const unregister = registerShortcut({
    key: "k",
    meta: true,
    id: "my-launcher-toggle",
    action: () => { ... }
  });

  return () => {
    unregister(); // Clean up on unmount
  };
});
```

## Related Concepts

- [launcher-trigger-collision](/manual/diagnostic/launcher-trigger-collision): Similar uniqueness requirements for Launcher view triggers.
- [Modules](/manual/modules/introduction): How the Standard module system handles distributed features.

---

See also: [https://stnd.build/duplicate-shortcut](https://stnd.build/duplicate-shortcut)
