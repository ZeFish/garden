---
title: "Note Status & Colors"
description: "What every status icon and color means, and where to change how they appear."
aliases: []
mode: read
permalink: "publish/status"
publish: true
tags: []
type: note
visibility: public
order: 40
---

<a id="status"></a>
<a id="indicators"></a>
# Note Status & Colors

Every note carries one status, shown with the same color everywhere: the title bar icon, the panel badge, the panel's top accent and the thin bar at the bottom of the note.

| Status | Color | Icon | Meaning |
|---|---|---|---|
| **Local** | grey | `cloud-off` | Lives only in your vault. Never shared. |
| **Queued** | amber | `upload-cloud` | Marked `publish: true`, waiting for its first upload. |
| **Synced** | green | `globe` | Live, and identical to your local note. |
| **Modified** | sky blue | `upload-cloud` | Online, but you changed it locally since. Publish to update. |
| **Outdated** | orange | `arrow-down-circle` | A newer version exists online (edited on the web or another device). Pull it, or force-publish yours. |
| **Unpublished (online)** | red | `alert-circle` | You set `publish: false`, but the note is still live. Unpublish it, or republish. |
| **To download** | orange | `↓ N` in the panel header | Online, but not in this vault. See [Notes to download](/guide/publish/sync#download). |

A synced note's icon also shows its **visibility**: `globe` for Public, `eye-off` (yellow) for Unlisted — reachable only by its direct link — and `lock` (violet) for Private — visible only to you, signed in.

## Settings

- **Panel top status indicator** — the accent at the top of the panel *and* the bar at the bottom of each note: *Garden* (animated organic gradient), *Subtle* (a thin line) or *Disabled*.
- **Publish status badge location** — title bar (default), status bar, ribbon, or hidden. Hold **⌥ Option** (Mac) or **Alt** while the settings are open to reveal it.

Hovering any status icon shows its label, for example *Garden Status — Synced*.


## See also

- [Synchronize your vault](/guide/publish/sync)
- [Settings & commands](/guide/publish/obsidian-reference)
