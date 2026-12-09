---
title: Hook Entry Has No Path
permalink: diagnostic/hook-entry-no-path
publish: true
visibility: public
tags:
  - manual
created: 2026-12-08T23:45:00.000Z
modified: 2026-12-08T23:45:00.000Z
---

# Hook Entry Has No Path

> **Error:** `Hook "X" (module "Y") has an entry with no path: {...}.`

## The Problem

A module's `hooks:` entry is an object that names no file. The loader reads the file from one of three keys: `action` (logic hooks and action handlers), `ui` (components), or `component` (older spelling of `ui`). The entry has none of them.

The usual slip is `entrypoint`. It is the right key for `routes:` and `middleware:`, so it looks natural in `hooks:` too, but the hook loader does not read it.

## The Why

Before this check, such an entry was dropped in silence: the module loaded, the build passed, and the hook simply never ran. Nothing pointed at the manifest. `stnd.build`'s own `/api/mcp` hit it: its provider was registered with `entrypoint:`, and the endpoint came up online with zero tools.

## The Solution

Name the file with `action` (or `ui` for a component):

```js
hooks: {
  "stnd:agents:register": [{ action: "./agents.js", server: true }],
}
```

## Related Concepts

- [hook-kind-mismatch](/manual/diagnostic/hook-kind-mismatch): how a hook name is classified as logic or UI.
- [Hooks & Extension Points](/manual/modules/hooks): the full `hooks:` API.
