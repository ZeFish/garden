---
title: Cross-Module Call
permalink: diagnostic/cross-module-call
publish: true
visibility: public
tags:
  - manual
  - diagnostics
created: 2026-12-09T05:00:00.000Z
modified: 2026-12-09T05:00:00.000Z
---

# Cross-Module Call

> **Error:** `[ERR_CROSS_MODULE_CALL] A module calls an Astro action or fetches an API route that a sibling feature module owns. Law #4: a dependency is a dependency, with or without an import.`

---

## The Problem

A file in `modules/A/` uses something `modules/B/` defines, without importing it:

```ts
// modules/launcher/views/ModeratorView.svelte
import { actions } from "astro:actions";
await actions.banUser({ id }); // banUser is defined in modules/moderator/actions.ts

// modules/core/search.js (before it moved into manual)
await fetch("/api/search"); // /api/search is a route of modules/manual
```

Astro merges every module's actions into one `actions` object, and routes are just URLs, so nothing is imported, and import checkers (dependency-cruiser, `stnd check`) see nothing.

---

## The Why

It is the same coupling as a [cross-module import](/manual/diagnostic/cross-module-import), only hidden:

1. **Removing B breaks A, silently.** Delete `modules/moderator/` and the build still passes. `ModeratorView` fails at runtime, when someone clicks.
2. **The owner cannot see its callers.** Renaming or reshaping `banUser` gives no error anywhere. The contract exists, but nobody wrote it down.
3. **It happened.** In stnd.gd, the editor's image paste used the `uploadImage` action of `upload-system`. Removing `upload-system` would have broken image paste with a green build.

---

## The Solution

Put the caller where the callee lives, or the callee where everyone may call it:

### 1. Move the UI into the owning module (preferred)
A module that owns actions also owns the screen that uses them. It registers that screen through a hook, and the host only opens the zone:

```js
// modules/moderator/index.module.js
hooks: {
  "launcher:view": [{ trigger: "::moderator", component: "./views/ModeratorView.svelte", meta: { title: "Moderation" } }],
}
```

### 2. Give the module its own copy of a small capability
If what is shared is small and has no domain behind it, each module owns its own. The editor now has its own `uploadImage`: storing an image is not a conversion, and it does not need a second module.

### 3. Provide a service the caller reads by name
When a host screen needs a capability that a feature owns, the feature provides it through its manifest `store` key, and the host reads it with `inject(name, fallback)`. The host depends on a name, not on a module, and degrades if nobody provides it:

```js
// modules/billing/index.module.js
store: { billing: "./client.js#billing" },

// modules/launcher/views/AccountSettingsView.svelte
const billing = inject("billing", null);
await billing?.openPortalOrCheckout(isPaid);
```

This is how the launcher's settings reach billing and custom domains, and how the manual provides `search` to the launcher.

### 4. Move the action or route to the foundation
If every module legitimately needs it, it belongs to `core`, which any feature may call.

### Events are the loose channel
A `CustomEvent` dispatched by one module and heard by another is allowed: neither breaks if the other is gone. `pnpm check:module-boundaries` lists them, for information.

---

## How it is checked

`pnpm check:module-boundaries` maps each app's actions (`modules/*/actions.ts`) and API routes (`index.module.js`) to their owner, then reports every call from another feature module. In `pnpm check` it runs with `--ratchet`: the violations that existed when the check was born are listed in `scripts/module-boundaries.baseline.json`, and only new ones fail.

## Related Concepts

- [cross-module-import](/manual/diagnostic/cross-module-import): the same rule for imports.
- [foundation-imports-feature](/manual/diagnostic/foundation-imports-feature): the foundation depending on a feature.
- [Hooks & Extension Points](/manual/modules/hooks): how a module fills another's zone.
