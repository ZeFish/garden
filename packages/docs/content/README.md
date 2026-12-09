---
aliases: []
created: 2026-07-01 13:20
modified: 2026-07-04 09:21
mode: read
publish: false
tags:
  - manual
theme: 
type: note
visibility: private
---

# 📖 The Standard Manual (`stnd.build`) - Editorial State

This document serves as the Project Board and context for writing and maintaining the `@stnd` Framework Manual.

## 🎭 The Tone (The Voice)
**Target: Industrial Graphic Standards Manual (NASA / EPA Graphic Standards 1970s)**
- **Tone**: Dictatorial, surgical, absolute, cold.
- **Writing Rules**:
  - Never suggest. Always dictate.
  - No emotion, no jokes, no emojis.
  - Use architectural vocabulary (invariants, operational boundaries, integrity, zero tolerance).
  - Avoid organic metaphors (no *“garden”*, no *“seeds”*). We speak of *“structures”*, *“nodes”*, *“grids”*.

## 🏗️ Structure — five books

`pages.js`'s `BOOKS`, in shelf order. Every book's slug now equals its
folder/permalink prefix — no decoupling left anywhere:

1. **Philosophy** (`philosophy/`) — why the framework exists: Introduction,
   History, System Requirements, Engineering Philosophy (the laws, the
   layers, the naming rule, the Lightroom documentation rule).
2. **Norms** (`standard/{vault,markdown,syntax,design,photo}/`) — the design
   system's own norms, one book per content type. *What must be true*,
   never *how it's implemented*.
3. **Framework** (`system/`) — every hand-written how-it-works page,
   including the hand-written API/CLI docs. Prose, not generated. (Named
   `system/` because this is where the framework's *system* is explained —
   not to be confused with the Reference book below, which is generated.)
4. **Reference** (`reference/` + `apps/`) — purely generated: every
   `@stnd/*` package/app README, live-globbed, no hand-written page mixed
   in.
5. **Diagnostics** (`diagnostic/`) — lookup only, never read in sequence:
   every fatal-error page linked directly from a runtime error message.
   Error pages carry no number; a fixed sequence would just need
   reshuffling every time one is added.

**Diagnostics is the one folder you cannot rename casually.** 14+ fatal
error messages across `packages/**` hardcode a full URL to a page in this
book (`stnd.build/manual/diagnostic/<slug>`). Before touching that folder
or any page's permalink inside it, `grep -r "stnd.build/manual/diagnostic"
packages/` and update every hit in the same change — the whole point of
this rule existing is that it's been forgotten and fixed the hard way more
than once already.

No numbers anywhere — in titles, filenames, or folder names. Position in the
sidebar already communicates order; a number is a copy of that information
that goes stale the moment something moves.

Folder location is otherwise cosmetic — routing is driven entirely by each
page's frontmatter `permalink`, not by its path (see `pages.js`).
