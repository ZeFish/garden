---
title: "Reveal — Story Mode Parity (Swift → Tauri)"
created: 2026-07-23
status: draft
scope: apps/reveal
---

# Reveal — Story Mode Parity

Bring the Tauri `reveal` app's Story mode to parity with the retired Swift reference (`apps/reveal/Sources/Reveal/`). Three gaps, one design.

## Context

The Tauri port already has a working Story mode: the markdown-note block model (`src/lib/story.js`), the Rust note helpers (`src-tauri/src/story.rs`), `StoryView`/`StoryComposer`, Garden publish, and local HTML/PDF export. The retired Swift app (`Sources/Reveal/`) remains the interface specification the port tracks for parity.

Three gaps to close:

| Gap | Swift reference | Tauri today |
|---|---|---|
| THÈME panel | `StoryThemeView` writes Garden tokens into frontmatter | nothing |
| Pinned/Recent notes | `StoryNotesSidebar` — ÉPINGLÉES + RÉCENTES | nothing |
| Two-mode sidebar swap | sidebar *body* swaps when STORY active | only content area swaps; sidebar body is constant |

Out of scope this round: the CONTEUR floating thumbnail picker (`n` key) — deferred.

## Goals & non-goals

**Goals**
- A THÈME panel in the sidebar's STORY tab that writes Garden theme tokens into the note's frontmatter.
- Pinned (ÉPINGLÉES) and recent (RÉCENTES) story-note lists in the sidebar's STORY tab.
- The sidebar body swaps between folder tree (FRAMES) and THÈME + notes (STORY), matching Swift `folderBrowser`.

**Non-goals**
- CONTEUR floating picker.
- Changing the existing note body/block model (`story.js` `parseStory`/`serializeStory`).
- Changing publish or export behavior.
- Any cull/develop/import parity work.

## Architecture

### The note mutation funnel

Today two writers touch story notes through different abstractions:
- `story.rs::toggle` / `stamp_garden_url` — raw string rewriting in Rust.
- `src/lib/story.js::serializeStory` → `save_story_note` — full body rebuild in TS.

We add a third concern (theme tokens + pin state) that is purely frontmatter. To keep **one owner per concern**, port the Swift `StoryNote` model (`StoryNote.swift:13-323`) into Rust as the single read/parse/mutate surface for frontmatter. The TS `serializeStory` continues to own *body* rebuilds; Rust owns *frontmatter* mutation.

```
src-tauri/src/story.rs (expanded)
  pub struct StoryNote {
      url: PathBuf,
      frontmatter: Vec<String>,   // raw lines between the fences, verbatim
      body: String,               // everything after the closing fence
  }
    StoryNote::load(dir) -> StoryNote
    StoryNote::parse(raw) -> StoryNote
    .set_frontmatter(key, value: Option<String>)   // None = delete key
    .frontmatter_value(key) -> Option<String>
    .theme_tokens() -> ThemeTokens
    .set_theme(tokens)                              // derives light + fg
    .pinned() -> bool
    .set_pinned(bool)
    .save() -> io::Result<()>
  fn list_story_notes(roots) -> Vec<StoryNoteInfo>

  // Existing fns refactored onto the struct (no behavior change):
  // stems, toggle, content_for_publish, stamp_garden_url
```

The frontmatter model is a direct port of `StoryNote.swift:13-103`: a `Vec<String>` of raw lines with surgical key get/set, preserving every key we don't touch verbatim. `set_frontmatter(key, None)` deletes the key.

### Invariants (file-over-app)

These are non-negotiable — the design exists to enforce them:

1. **The note on disk is the source of truth.** All theme tokens, pin state, embeds, and captions live inside the note as plain text. Delete reveal and the `.md` is still a complete, readable story.
2. **One owner per concern.** Rust `StoryNote` owns frontmatter mutation; TS `serializeStory` owns body rebuilds. No second TS frontmatter writer.
3. **Read-modify-write from disk.** `story_set_theme` and `story_set_pinned` must always load the current note from disk, mutate only their keys via `set_frontmatter`, and write back — never write from an in-memory copy. (Same pattern as the existing `stamp_garden_url`, `story.rs:88-107`.)
4. **Flush before cross-concern writes.** The composer must flush any pending body edits (`save_story_note`) before a theme or pin command fires, so a frontmatter write can't clobber unsaved body edits.

### Theme tokens

Garden theme tokens written into frontmatter (exact key names from Swift `setStoryTheme` `StoryModel.swift:342-360` and `ThemeTokens.swift:54-60`):

```yaml
---
publish: true
color-dark-background: "#15110D"   # FOND — you work the dark side
color-dark-foreground: "#F5F1EA"   # derived: contrast ink (warm, not flat white)
color-light-background: "#F5F1EA"  # derived: the dark foreground
color-light-foreground: "#15110D"  # derived: the dark background (swap)
color-dark-accent: "#D6202C"       # ACCENT — Leica red, scheme-prefixed
color-light-accent: "#D6202C"      # same value, scheme-prefixed
font-header: "Sohne"               # TITRES (quoted; absent = system)
font-text: "Lexend"                # TEXTE  (quoted; absent = system)
---
```

**Key names are the real Garden vocabulary** — `color-{dark,light}-{background,foreground}`, `color-{dark,light}-accent`, `font-header`, `font-text` — not abbreviated `dark-bg`/`accent`. The accent is **scheme-prefixed** (both `color-dark-accent` and `color-light-accent` written to the same value).

**`derive_foreground(bg_hex) -> hex`** is ported from `ThemeTokens.swift:9-13`: relative luminance (`0.2126R + 0.7152G + 0.0722B`), threshold `< 0.5` → `#F5F1EA` (warm near-white), else `#15110D` (warm near-black). **Two warm ink tones, not flat black/white.**

The user picks only dark-bg + accent + two fonts; the light side and both foregrounds are derived. The write mirrors Swift `setStoryTheme` exactly: given dark-bg `B`, derived fg `F = derive_foreground(B)`, and accent `A`:
- `color-dark-background = B`, `color-dark-foreground = F`
- `color-light-background = F`, `color-light-foreground = B` (the swap)
- `color-dark-accent = A`, `color-light-accent = A`

**Defaults = unspecified.** A fresh note has *no* theme keys. The published note inherits the Garden/site default theme. The THÈME panel opens showing the Garden defaults as display-only current values but writes nothing until the user changes a control. `story_load_theme` returns `Option<String>` per token (`None` = unspecified / inherits) so the panel can distinguish "inherits default" from "explicitly set to the default value."

`derive_foreground(bg_hex) -> hex` is ported from `ThemeTokens.swift:9` (relative luminance → warm ink). The user picks only dark-bg + accent + two fonts; the light side and both foregrounds are derived.

Setting a control back to its default/unset value **deletes** the key from frontmatter (via `set_frontmatter(key, None)`), not writes an empty string. The THÈME panel provides a per-control reset affordance.

### Pin state — frontmatter, not prefs

```yaml
pinned: true
pinned-at: 2026-07-23T14:03:00Z
```

- `set_pinned(true)` adds both keys; `set_pinned(false)` removes both.
- **Deliberate divergence from Swift:** the Swift version stored pinned notes in `Preferences.pinnedNotes` (an array of paths, `StoryModel.swift:72-96`). This design moves pin state into the note's frontmatter so it travels with the note and survives reinstall/machine moves — more faithful to reveal's file-first rule.
- **Pinned list is derived by scan.** `list_story_notes` walks registered roots, filters `pinned == true`, sorts by `pinned-at`. No separate store.
- **Recent list is derived by note mtime** (as Swift does), top N most-recently-modified notes with ≥1 embed.

**Pin ordering invariant.** Since pin state lives in frontmatter, display order can't be a separate list. When the user reorders ÉPINGLÉES, rewrite `pinned-at` timestamps across the affected notes so the chronological sort matches the new order (earliest `pinned-at` = top). This keeps pin order file-over-app too.

**Reorder algorithm.** On reorder, assign `pinned-at` values monotonically increasing down the new list so the chronological sort reproduces the displayed order exactly. Concretely: for each pinned note at display index `i` (0 = top), set `pinned-at = now - i*60s` (a 60-second stride keeps values distinct and human-readable as ISO). Rewrite all pinned notes' `pinned-at` on every reorder — simplest and always correct. New pins default to `pinned-at = now` (top of list).

## Command surface

New Tauri commands (registered in `generate_handler!`, `lib.rs:2940-3009`):

| Command | Signature | Purpose |
|---|---|---|
| `story_load_theme` | `(dir) -> ThemeTokens` | read current tokens (Options) for the THÈME panel |
| `story_set_theme` | `(dir, tokens: ThemeTokens) -> ()` | write/delete all 8 frontmatter keys, derive light + fg, save (read-modify-write from disk) |
| `story_set_pinned` | `(dir, pinned: bool, pinned_at: Option<String>) -> ()` | set/clear pin, save (read-modify-write from disk) |
| `list_story_notes` | `() -> Vec<StoryNoteInfo>` | one scan; frontend splits into pinned/recent |

Types:

```rust
struct ThemeTokens {
    dark_background: Option<String>,      // "color-dark-background"
    dark_foreground: Option<String>,      // derived → "color-dark-foreground"
    light_background: Option<String>,     // derived → "color-light-background"
    light_foreground: Option<String>,     // derived → "color-light-foreground"
    dark_accent: Option<String>,          // "color-dark-accent"
    light_accent: Option<String>,         // "color-light-accent" (same value)
    font_header: Option<String>,          // None = unspecified (inherits system)
    font_text: Option<String>,            // None = unspecified
}

struct StoryNoteInfo {
    note_path: String,
    folder_path: String,
    folder_name: String,
    mtime: f64,            // epoch seconds
    pinned: bool,
    pinned_at: Option<String>,
    thumb_stems: Vec<String>,   // up to 3, for the row thumbnail strip
}
```

Existing commands stay: `story_stems`, `story_toggle`, `load_story_note`, `save_story_note`, `story_dirs`. `story_toggle` and `stamp_garden_url` refactor internally to go through the new `StoryNote` struct (no behavior change).

## Sidebar mode-swap UX

**Today:** the FRAMES/STORYTELLING tabs (`Sidebar.svelte:565-575`) switch only the content area. The sidebar body (`.tree` at `:577`, `.lib-section` at `:674`) is identical in both modes.

**Target:** when `mode === "story"`, the sidebar body swaps to a STORY-specific composition. Brand cluster + tabs stay constant.

```
┌─ brand cluster ────────────────────────── unchanged ──┐
├─ [Frames] [Storytelling]  ────────────────── unchanged ┤
│                                                        │
│  mode === "cull":              mode === "story":       │
│  ┌─ .tree (folder tree) ─┐     ┌─ THÈME (collapsible) ┐│
│  │  All Library           │     │ │ StoryThemePanel    ││
│  │  catalogue trees       │     │ │ DÉVELOPPER / PUBLIER││
│  │  story dots            │     │ └────────────────────┘│
│  └────────────────────────┘     ┌─ ÉPINGLÉES (pinned) ─┐│
│  ┌─ Bibliothèque ─────────┐     │ │ drag-reorderable   ││
│  │  catalogue note        │     │ │ folder · 3 thumbs  ││
│  └────────────────────────┘     │ │ unpin on hover     ││
│                                  │ └────────────────────┘│
│                                  ┌─ RÉCENTES (recent) ──┐│
│                                  │ │ by mtime, top 12   ││
│                                  │ │ pin on hover       ││
│                                  │ └────────────────────┘│
└──────────────────────────────────────────────────────────┘
```

Behaviors (ported from Swift `folderBrowser` `CullView.swift:531-578` and `StoryNotesSidebar:2150-2280`):
- THÈME is collapsible, defaults open. Contains `StoryThemePanel` plus the DÉVELOPPER / PUBLIER actions (moved into the sidebar in STORY mode, per Swift `themeSection` `CullView.swift:612-677`).
- ÉPINGLÉES rows are drag-reorderable. Reorder rewrites `pinned-at` across affected notes (pin ordering invariant). Drop-to-pin from RÉCENTES. Hover reveals unpin.
- RÉCENTES rows are read-only; click opens that folder's story. Hover reveals pin.
- Clicking any note row sets `curDir` to the note's folder — same as clicking a folder in the tree.
- Empty states: ÉPINGLÉES empty → "Aucune histoire épinglée"; RÉCENTES empty → "Aucune histoire récente".

The swap is a pure `{#if mode === "story"}` branch in `Sidebar.svelte` around the `.tree`/`.lib-section` block. No new component hierarchy — just conditional content. Story-specific pieces become new child components under `src/lib/components/sidebar/`.

## New components

### `src/lib/components/sidebar/StoryThemePanel.svelte` (port of `StoryThemeView`)

- Local state: `bg`, `accent`, `fontHeader`, `fontText` — all `Option` (None = unspecified).
- `onMount`: `invoke('story_load_theme', { dir })` → populate. None values render as the Garden default (display-only).
- Controls: live preview swatch (fond + derived fg "Aa" + accent dot), `FOND` color row, `ACCENT` color row, `TITRES`/`TEXTE` font `<select>` rows from the curated `@stnd/fonts` list.
- Color picker: native `<input type="color">` (hex in/out). Font menu: styled `<select>` matching the existing capsule aesthetic.
- Debounced 250ms → `invoke('story_set_theme', { dir, tokens })`. Rust derives light + fg, saves. No TS derivation logic.
- Per-control reset affordance → sets that token to None → `story_set_theme` deletes the key.

Font list (11 fonts, from `StoryTheme.swift:11-23`): Système, Söhne, Avenir Next, Lexend, Instrument Sans, Baskerville, Bookerly, Adobe Jenson Pro, New Burns, National Park, Wonder. "Système" = None = key absent (inherits default).

### `src/lib/components/sidebar/StoryNotesList.svelte` (port of `StoryNotesSidebar`)

- Props: `pinned` / `recent` arrays of `StoryNoteInfo`, plus `onOpen(dir)`, `onUnpin(path)`, `onPin(path)`, `onReorder(from, to)`.
- Two sub-sections (ÉPINGLÉES / RÉCENTES). Each row: folder name + 3-thumbnail strip (from `thumb_stems` via the existing preview pipeline) + relative mtime.
- Pinned section drag-reorderable. Reuse the folder tree's existing DnD pattern (`Sidebar.svelte:224-307`) — do not introduce a second DnD library.
- Data source: `+page.svelte` calls `list_story_notes()` on boot and on `story_dirs` change, splits into pinned (sorted by `pinned-at`) and recent (sorted by mtime, top 12).

### `+page.svelte` wiring

- Add `pinnedStories` / `recentStories` state. Refresh after any `story_set_pinned`, `save_story_note`, or `story_toggle`.
- Pass `mode`-appropriate props to `<Sidebar>` (already receives `mode`).
- Reorder handler calls `story_set_pinned` for each affected note with shifted `pinned-at` values.

## Defaults & constants

- THÈME defaults: **unspecified** (no keys in frontmatter; note inherits Garden default). Reference display values: warm near-black `#15110D` + Leica red `#D6202C` (from `StoryModel.swift:54-55`) — shown in the panel only, never auto-written.
- Recent list size: top **12**.
- Font list: the 11-font `@stnd/fonts` set (`StoryTheme.swift:11-23`).

## Error handling

- `StoryNote::load` on a missing file → empty note (existing behavior, `story.rs` + `StoryNote.swift:48-52`). No error to the UI.
- `story_set_theme` / `story_set_pinned` on an unreadable/unwritable note → return `io::Error`; the UI surfaces a non-blocking toast (reuse the existing `notify_user` channel). The panel keeps its in-memory state so the user can retry.
- `list_story_notes` skips unreadable notes (log, don't fail the whole list).
- Frontmatter parse with no closing `---` fence → treat whole content as body, frontmatter empty (mirrors `StoryNote.swift:67-68` and `story.js:44-49`).

## Testing

- **Rust unit tests** in `story.rs` (extend the existing `#[cfg(test)] mod tests`):
  - `set_frontmatter` add / replace / delete (None).
  - `set_theme` writes dark-bg + accent + derives light + fg; clearing a token deletes its key.
  - `set_pinned` true writes `pinned` + `pinned-at`; false removes both.
  - `derive_foreground` on known dark/light hexes.
  - Round-trip: parse a note with arbitrary frontmatter, mutate one key, save, reload — untouched keys are byte-identical.
  - `list_story_notes` over a temp tree with pinned + unpinned notes.
- **TS** (`story.js` already tested by use; no new logic added there).
- **Manual QA:**
  - Open THÈME on a fresh note → no frontmatter keys written until a control changes.
  - Change FOND → verify only `dark-bg` + derived keys appear; body untouched.
  - Pin a note → `pinned` + `pinned-at` appear; ÉPINGLÉES shows it; unpin → keys removed.
  - Reorder ÉPINGLÉES → `pinned-at` order rewritten to match.
  - STORY ↔ FRAMES tab → sidebar body swaps; brand cluster + tabs constant.
  - Composer unsaved body edit + THÈME change → no body loss (invariant 4).

## Build sequence (preview — full plan in writing-plans output)

1. Port `StoryNote` frontmatter model into `story.rs` + unit tests.
2. Refactor existing `story.rs` fns onto the struct.
3. Add `ThemeTokens`, `derive_foreground`, theme commands.
4. Add pin state, `StoryNoteInfo`, `list_story_notes`, pin commands.
5. `StoryThemePanel.svelte` + wire into sidebar STORY branch.
6. `StoryNotesList.svelte` + `+page.svelte` state wiring.
7. Sidebar `{#if mode === "story"}` body swap + move DÉVELOPPER/PUBLIER into THÈME section.
8. Manual QA pass; update `apps/reveal/README.md` (Swift-parity section).

## References

- Swift reference: `apps/reveal/Sources/Reveal/StoryNote.swift`, `StoryTheme.swift`, `StoryModel.swift`, `ThemeTokens.swift`, `CullView.swift` (`folderBrowser`, `themeSection`, `StoryNotesSidebar`).
- Tauri current: `apps/reveal/src-tauri/src/story.rs`, `apps/reveal/src/lib/story.js`, `apps/reveal/src/lib/components/Sidebar.svelte`, `apps/reveal/src/routes/+page.svelte`.
- Conventions: root `README.md` (file-first, sync code+docs); `AGENTS.md` points back to it.
