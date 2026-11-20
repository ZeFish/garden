---
title: Standard Archive — Phase 1 Design (Archive Engine)
created: 2026-11-20
status: approved
---

# Standard Archive — Phase 1 Design (Archive Engine)

> Working name: **Standard Archive** (`apps/obsidian-standard-archive`, plugin ID `standard-archive`). Final public naming is intentionally deferred until the engine is proven in daily use.

## Intent and the Why

Thoughts come and go ("les pensées viennent et partent"). Over time, an active Obsidian vault accumulates notes from past preoccupations, finished projects, and old daily logs. Even when the information still has long-term value, seeing inactive notes mixed into active folders creates mental friction.

The goal of this plugin is to keep the active workspace clean and aligned with what actually occupies Francis's mind today—regardless of where, when, or how a note was created. Notes that are actively opened or edited stay at the surface; notes left untouched drift quietly into `Archive/` according to explicit rules. Nothing is ever deleted: every note stays intact, linked, and searchable.

Phase 1 focuses strictly on the **archive engine**. A chronological **memory timeline ("frise de mémoire")** showing thoughts appearing, living, and settling into archive is planned for **Phase 2**; Phase 1 records clean lifecycle metadata so Phase 2 can plug directly into it without migration.

## Goals, Non-Goals, and Anti-Goals

### Goals

- Track real note usage (`file-open` and `modify`) silently in plugin data without modifying Markdown files on read.
- Automatically archive inactive notes that match ordered user-defined rules (folder prefix, tag, inactivity duration) by physically moving them into `Archive/` via Obsidian's `fileManager.renameFile()` so all wikilinks and embeds stay valid.
- Protect evergreen and sensitive areas of the vault through strict, precedence-first immunities (excluded folders, excluded tags, published notes, and per-note frontmatter overrides).
- Stamp archived notes with clean frontmatter metadata (`archived_at`, `archived_from`, `#archived`) to power both 1-click restoration and the future Phase 2 memory timeline.
- Provide a quiet banner on archived notes offering a voluntary 1-click **Wake up** action that restores the note to its original folder.
- Provide a **Preview archive sweep** (dry-run) workflow so rules can be tested safely before turning on automatic sweeps.

### Non-Goals (Phase 1)

- Building the Phase 2 memory timeline UI.
- Deleting or trashing notes automatically (archival only, never deletion).
- Writing `last_opened` timestamps into note frontmatter on read.
- Building custom cross-device sync for the read-activity ledger beyond Obsidian's own plugin data sync (notes edited on other devices still stay alive via filesystem `mtime`).
- Finalizing public branding or Obsidian Community Plugin submission.

### Anti-Goals

- **Silent surprise disappearance:** archiving a sacred/evergreen note (`Journal/`, `Kernel/`, `Plateforme/`, dashboards, published notes) or yanking away the note currently open in the active editor.
- **Read-induced churn:** dirtying `.md` files, bumping `mtime`, or causing Git/Sync noise simply because a note was opened to read.
- **Punishing archive browsing:** automatically pulling an archived note back into active folders just because the user opened it to look up an old memory or reference.
- **Link rot or overwrite:** breaking wikilinks/embeds on move, or overwriting an existing file when a filename collision occurs in `Archive/` or on wake-up.

## Constraints

- **Location and stack:** Standalone plugin in `apps/obsidian-standard-archive/` inside the `utopie` monorepo, matching the lightweight setup of `apps/obsidian-standard-voice/`: plain JavaScript (`"use strict"`), `esbuild` CJS bundling (`main.js` + concatenated per-feature `styles.css`), `node --test` unit tests, and build-time deploy + reload into `Atelier/.obsidian/plugins/standard-archive` via `obsidian vault=Atelier plugin:reload`.
- **Cross-platform:** `isDesktopOnly: false`. Runtime plugin code must use only the Obsidian API and browser primitives (no Node `fs`/`path` in runtime bundles).
- **Language and styling:** All committed code, docs, and plugin UI copy are in English. CSS must use Obsidian semantic theme variables (and `@stnd/styles` tokens where applicable) with zero hardcoded colors.
- **Testability:** Pure domain logic (activity calculation, immunity checks, ordered rule matching, destination template rendering, collision-safe path generation, frontmatter transformations) must be decoupled from the Obsidian runtime so it runs under `node --test` without an Obsidian host.

## Approaches Considered

### Approach A — Standalone plugin (`apps/obsidian-standard-archive`) with internal activity ledger *(Selected)*

Built on the exact model of `apps/obsidian-standard-voice`. Listens to `workspace.on("file-open")` and `vault.on("modify")` and stores `lastOpened` timestamps in the plugin's own `data.json` (kept synced across file renames/deletes). Markdown files are never written on read. Frontmatter (`archived_at`, `archived_from`, `#archived`) is written only when a note is actually archived.

- **Tradeoffs:** Adds one more focused plugin to `apps/`, which requires maintaining a small 4-file scaffold, but keeps the engine cleanly isolated and ready to host the Phase 2 memory timeline without crowding Chisel.

### Approach B — Vault feature inside `apps/obsidian-chisel` (`src/features/archive/`)

Runs the same archive engine inside Chisel's *Vault* settings tab alongside `Hollow` and `Seedbeds`.

- **Tradeoffs:** Zero new plugin to install or maintain, but Chisel already carries 14 features; once Phase 2 adds a dedicated timeline view, it would outgrow Chisel and force an extraction later.

### Approach C — Standalone plugin storing `last_opened` in Markdown frontmatter

Writes `last_opened` directly into each note's YAML frontmatter whenever opened, making activity 100% file-native, automatically synced across devices, and directly queryable in Obsidian Bases.

- **Tradeoffs:** Every read mutates the file on disk, polluting `mtime`, triggering constant sync traffic, and risking sync conflicts across Mac, iPhone, and Boox.

**Decision:** Francis selected **Approach A**.

## Detailed Design

Items explicitly agreed during brainstorming are stated directly; gaps filled in as proposals are marked *(designer call)* so Francis can confirm or override them.

### 1. Activity Tracking

Obsidian's API (`workspace.getLastOpenFiles()`) only exposes the last 10 filenames with no timestamps. Therefore the plugin tracks usage itself:

- Listen to `workspace.on("file-open")` for `.md` files and record `lastOpened = Date.now()` in `data.json` under `activity[file.path]`.
- Keep `activity` consistent on `vault.on("rename")` (move key from `oldPath` to `newPath`) and `vault.on("delete")` (remove key).
- Ignore self-triggered `modify` events caused by the plugin's own archive/wake frontmatter edits so archival never resets activity or loops.
- **Effective last-used timestamp** *(designer call)*: `Math.max(activity[file.path]?.lastOpened || 0, file.stat.mtime)`. For notes never opened since plugin install (or edited on mobile/Boox where `data.json` may lag), `file.stat.mtime` serves as the automatic baseline.
- Opening a note already inside the archive root does **not** wake it up and does not trigger any file write.

### 2. Immunities and Rule Engine

Evaluation order for any `.md` file during an automatic or preview sweep:

1. **Currently open active-editor guard** *(designer call)*: never include a file that is currently open in any workspace leaf during an automatic sweep. (Manual `Archive current note now` overrides this.)
2. **Already archived guard:** skip any file already inside the configured `archiveRoot` (default: `Archive`) or carrying archived frontmatter (`archived_from` or frontmatter tag `archived`).
3. **Per-note frontmatter override** *(designer call)*:
   - `archive: never` or `archive: false` → immune forever (skip).
   - `archive: <positive number>` (e.g. `archive: 7`) → explicit opt-in override for this note. It bypasses `excludedFolders`, `protectRootFiles`, and rule matching requirements; the note becomes eligible after `<N>` inactive days using the first matching enabled rule's destination template, or the plugin's default destination template if no rule matches. (`protectPublished` still applies unless the user manually archives it.)
4. **Global immunities** *(all visible and editable in Settings)*:
   - `excludedFolders`: empty (`[]`) in plugin defaults so no vault-specific folder names are hardcoded in the plugin. (`archiveRoot` is already skipped automatically by step 2.) Personal exclusions for Francis's `Atelier` vault (`Kernel`, `Journal`, `Plateforme`) live only in his vault instance's `data.json`, fully visible and editable in Settings.
   - `excludedTags`: empty (`[]`) in plugin defaults. Personal tag exclusions for `Atelier` (`sos`, `héritage`, `boussole`) live only in his vault instance's `data.json`, fully visible and editable in Settings.
   - Optional toggle `protectPublished` (default: `true`): skips notes with `publish: true` so Standard Garden public pages are never silently moved.
   - Optional toggle `protectRootFiles` (default: `true`): skips Markdown files directly at vault root (`README.md`, dashboards, etc.) from all automatic rules (only per-note `archive: <N>` or manual archiving can archive them).
5. **Ordered rules (first match wins)** *(designer call)*:
   - Each rule contains: `id`, `name`, `enabled`, `folder` (optional folder prefix; empty matches any non-excluded folder), `tag` (optional tag without `#`; empty matches any note), `inactiveDays` (integer >= 1), and `destination` (path template; falls back to plugin default template if empty).
   - A note is eligible when it matches an enabled rule AND `(now - lastUsedMs) >= rule.inactiveDays * 86_400_000`.
   - Rules are opt-in: if no rule matches a note (and it has no per-note `archive: <N>`), the note is untouched.

**Tag matching semantics** *(designer call)*:

- For `excludedTags` and rule `tag` filters, inspect all tags on the note (both frontmatter `tags` and inline `#tags` via Obsidian's `getAllTags(cache)`), normalized lowercase without a leading `#`. Parent tags match nested subtags (e.g. `famille` matches `famille` and `famille/séparation`), matching Obsidian's native tag behavior.
- For **archived status detection**, check only the note's location (`archiveRoot`) and **frontmatter** (`archived_from` or frontmatter `tags` containing `archived`). Inline `#archived` occurrences in body prose are ignored so Wake-up never has to regex-rewrite note content.

### 3. Destination Path Templates & Collision Safety

*(Designer call)* Destination paths support simple placeholders so the plugin aligns natively with Francis's `Archive/Chapitre XX/` convention while staying flexible for other vaults:

- `{root}` — configured `archiveRoot` (default `Archive`)
- `{YYYY}` — 4-digit year of archival (e.g. `2026`)
- `{YY}` — 2-digit year of archival (e.g. `26`)
- `{MM}` — 2-digit month of archival (e.g. `11`)
- `{folder}` — original relative folder path of the note (omitted cleanly if the note was at vault root)

Default plugin template *(designer call)*: `{root}/{YYYY}/{folder}` (universal and vault-agnostic). In Francis's `Atelier` instance settings, this can be configured to `{root}/Chapitre {YY}/{folder}` (for example, `Projets/Garden/Idea.md` archived in November 2026 moves to `Archive/Chapitre 26/Projets/Garden/Idea.md`). Because it is a plain template string in Settings, changing it requires no code change.

**Collision handling** *(designer call)*: Before calling `renameFile`, check if a file already exists at the target path. If it does, append ` (YYYY-MM-DD)` before `.md`, and if that also collides, append ` (YYYY-MM-DD-2)`, ` (YYYY-MM-DD-3)`, etc. Never overwrite an existing file.

### 4. Archiving Execution & Lifecycle Metadata

When archiving a note (via automatic sweep, preview confirmation, or manual command):

1. Compute destination path and create any missing parent folders in the vault.
2. Mark the file path as in-flight so the activity tracker ignores the upcoming `modify` / `rename` events.
3. Update frontmatter via `app.fileManager.processFrontMatter(file, fm => ...)`:
   - Set `archived_at` to today's local ISO date (`YYYY-MM-DD`).
   - Set `archived_from` to the note's original folder path (e.g. `Projets/Garden`, or `""` / `/` if vault root).
   - Add `archived` to `tags` if not already present (preserving existing tags and supporting both array and single-string YAML formats).
4. Move the note using `app.fileManager.renameFile(file, destPath)` so Obsidian automatically updates all wikilinks and embeds across the vault.
5. Append a compact lifecycle record `{ type: "archive", at: epochMs, from: oldPath, to: destPath, ruleId }` to `history` in `data.json` (bounded, e.g. last 500 entries, or unbounded lightweight array—left to builder) for auditability and future Phase 2 timeline enrichment.

### 5. Wake-Up Flow ("Réveiller")

Reading an archived note never moves it. Restoring an archived note is an explicit, calm action:

- **Archived note detection:** A note is treated as archived if its path is under `archiveRoot` OR its **frontmatter** contains `archived_from` or the frontmatter tag `archived`.
- **Quiet banner:** When an archived note is open in a Markdown view, display a subtle, unobtrusive banner at the top of the view:
  - If the note is inside `archiveRoot` with `archived_from`: `Archived on 2026-11-20 · from Projets/Garden` with a compact **Wake up** button (restores to `archived_from`).
  - If the note is inside `archiveRoot` without `archived_from` (e.g. a legacy manually-archived note): `Archived` with a **Wake up** button whose tooltip shows the fallback destination (vault root) *(designer call)*.
  - If the note is **outside** `archiveRoot` (e.g. manually dragged out of `Archive/` by the user, or tagged `archived` in place) *(designer call)*: `Marked as archived` with a **Clear archived status** button that clears archive metadata **in place** without moving the file.
- **Wake-up execution:**
  1. Determine whether to move: move only if the note currently resides inside `archiveRoot` (resolving target folder from `archived_from`, or vault root if absent, creating missing folders and applying collision-safe naming). If the note is already outside `archiveRoot`, keep it in its current folder.
  2. Mark path as in-flight.
  3. Update frontmatter via `processFrontMatter`: remove `archived_from`, remove `archived_at`, and remove `archived` from frontmatter `tags` (leaving all other tags untouched).
  4. If moving, move the file back with `app.fileManager.renameFile(file, targetPath)`.
  5. Set `activity[finalPath].lastOpened = Date.now()` so the woken note starts with a fresh inactivity window and is not immediately re-archived.
  6. Append `{ type: "wake", at: epochMs, from: oldPath, to: finalPath }` to `history` in `data.json`.
- **Optional auto-wake on edit** *(designer call)*: an off-by-default setting toggle. When off (recommended default), editing an archived note leaves it in place so fixing a typo never causes a surprise move; the user clicks **Wake up** whenever they truly want it back on their desk.

### 6. Sweep Cadence, Dry-Run Preview, and Commands

- **Safe initial state** *(designer call)*: `autoArchive` is **OFF by default** upon installation. The user configures rules, runs **Preview archive sweep** to verify exactly what would move, and turns on automatic sweeps when confident.
- **Automatic sweep cadence** *(designer call)*: when `autoArchive` is enabled, run one sweep after Obsidian workspace layout is ready (after a short startup delay, e.g. 15 seconds) and then periodically (default every 6 hours). Show a single quiet Obsidian `Notice` only when at least one note was archived (e.g. `Archived 3 inactive notes`).
- **Preview archive sweep modal** *(designer call)*: lists every currently eligible note grouped or sorted by rule, showing note title, rule name, days inactive, and `from -> to` path. Each row has a checkbox (selected by default) plus a quick **Protect** button (sets `archive: never` immediately and removes it from the list). A primary button **Archive selected (N)** runs the confirmed subset.
- **Manual `Archive current note now` behavior** *(designer call)*: works on any non-archived active note even if no sweep rule matches it—using the first matching enabled rule's destination template if one exists, otherwise falling back to the plugin's default destination template (`{root}/{YYYY}/{folder}` or whatever the user configured). If the note hits an immunity (`archive: never`, `publish: true`, `excludedFolders`, `excludedTags`, or `protectRootFiles`), open a compact confirmation modal naming the exact reason (`Cancel` / `Archive anyway`) rather than silently overriding protection or blocking the user permanently.
- **Command palette actions:**
  - `Standard Archive: Preview archive sweep`
  - `Standard Archive: Run archive sweep now`
  - `Standard Archive: Archive current note now`
  - `Standard Archive: Wake up current note`
  - `Standard Archive: Protect current note from archiving`

### 7. Phase 2 Readiness (Memory Timeline)

Phase 1 builds zero timeline UI, but deliberately preserves the exact signals Phase 2 will consume:

- Every note archived by the engine carries `archived_at` (`YYYY-MM-DD`) and `archived_from` alongside existing vault `created` / `modified` metadata.
- `data.json` maintains a lightweight `history` log of archive and wake events, enabling Phase 2 to visualize not only when a thought rested, but also when older thoughts resurfaced.

## What Is Left to the Builder

- Exact module/file breakdown inside `apps/obsidian-standard-archive/src/` (following the feature-slice pattern of `apps/obsidian-standard-voice/`).
- Exact DOM injection & cleanup mechanics for the archived-note banner across Reading View and Live Preview (preventing duplicate banners across leaf switches, pane splits, and mode toggles, and cleaning up cleanly on `onunload`).
- Debouncing/throttling strategy for persisting `data.json` on frequent `file-open` events so rapid note switching does not thrash disk I/O.
- Exact settings tab layout, rule editor interactions (add/edit/reorder/delete), and modal styling using Obsidian theme CSS variables.
- Exact `history` retention cap and pruning behavior in `data.json`.
- Unit test suite layout under `node --test` covering rule precedence, immunities, template rendering, collision handling, frontmatter mutation helpers, and activity-timestamp calculation.
