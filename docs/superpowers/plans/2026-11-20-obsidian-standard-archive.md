# Standard Archive (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Phase 1 standalone Obsidian plugin `apps/obsidian-standard-archive` that tracks note usage silently in plugin data, archives inactive notes physically into `Archive/` according to ordered rules and immunities, and supports voluntary 1-click wake-up and dry-run previews.

**Architecture:** Plain JavaScript CommonJS modules bundled with `esbuild` on the exact model of `apps/obsidian-standard-voice`. Pure decision logic (settings normalization, activity timestamp calculation, immunity checks, ordered rule matching, destination template rendering, collision-safe path resolution, and frontmatter helpers) lives in zero-Obsidian modules tested with `node --test`, while thin Obsidian adapters (`ActivityTracker`, `ArchiveService`, `ArchivedBannerManager`, modals, and `StandardArchiveSettingTab`) handle events, `fileManager` mutations, and UI.

**Tech Stack:** Node `>=18.14` (`node --test`), `esbuild`, Obsidian Plugin API (`minAppVersion: 1.6.0`), `pnpm` workspace.

**Spec:** `docs/superpowers/specs/2026-11-20-obsidian-standard-archive-design.md`

## Global Constraints

- Lives in `apps/obsidian-standard-archive/` with plugin ID `standard-archive`, working display name `Standard Archive`, `isDesktopOnly: false`, and no Node built-ins in runtime code (`src/`).
- All committed code, docs, and plugin UI copy are in English. Never hard-wrap prose paragraphs in `.md` files.
- CSS uses Obsidian semantic theme variables only (zero hardcoded hex/rgb/hsl colors).
- Plugin defaults must remain vault-agnostic: `autoArchive: false`, `archiveRoot: "Archive"`, `defaultTemplate: "{root}/{YYYY}/{folder}"`, `excludedFolders: []`, `excludedTags: []`, `protectPublished: true`, `protectRootFiles: true`, `autoWakeOnEdit: false`, `sweepIntervalHours: 6`, `rules: []`. Personal Atelier exclusions and `{root}/Chapitre {YY}/{folder}` live only in Atelier's local `data.json`.
- Markdown files are never modified on read. Archived detection checks only `archiveRoot` path and frontmatter (`archived_from` or frontmatter tag `archived`), never inline body `#archived`.
- Build deploys `main.js`, `styles.css`, and `manifest.json` to `Atelier/.obsidian/plugins/standard-archive` without touching `data.json`, and reloads via `obsidian vault=Atelier plugin:reload id=standard-archive`.
- Because the `utopie` repository working tree may have unrelated staged files from other projects, every commit step MUST use `git commit --only <exact-files> -m "..."`.

## Review Focus

- **Folder prefix boundary:** A rule or excluded folder `"Projets"` must match `"Projets/Foo.md"` and `"Projets/Sub/Bar.md"`, never `"Projets-old/Foo.md"`. *(Tested in Task 2)*
- **Empty `{folder}` and trailing slashes:** Archiving a vault-root file `Scratch.md` with template `"{root}/{YYYY}/{folder}"` or dirty `"Archive/"` must produce `"Archive/2026/Scratch.md"` with no double slashes or leading slash. *(Tested in Task 2)*
- **Non-uniform YAML `tags` shapes:** `applyArchiveFrontmatter` and `clearArchiveFrontmatter` must safely handle missing `tags`, scalar string `tags: "projet"`, `#`-prefixed or mixed-case tags, and deduplication without dropping unrelated tags. *(Tested in Task 2)*
- **Self-induced event loops:** `processFrontMatter` and `renameFile` emit `modify` and `rename` events; `inFlight` tracking must suppress self-triggered activity updates and `autoWakeOnEdit` triggers, and always release the lock in `finally`. *(Tested in Task 3)*
- **Partial sweep resilience:** If archiving one note fails mid-sweep (e.g. `renameFile` throws), `runSweep` must isolate the error, continue archiving the remaining notes, release `inFlight`, and report both `archived` and `failed` counts. *(Tested in Task 3)*

## File Structure

- `apps/obsidian-standard-archive/package.json` — Workspace manifest with `build`, `test`, and `check` scripts.
- `apps/obsidian-standard-archive/manifest.json` — Obsidian plugin manifest (`id: "standard-archive"`, `isDesktopOnly: false`).
- `apps/obsidian-standard-archive/build.js` — `esbuild` CJS bundler, feature `styles.css` concatenator, and safe vault deployer.
- `apps/obsidian-standard-archive/README.md` — Project README (with `type: project` frontmatter and commands/settings reference).
- `apps/obsidian-standard-archive/src/settings-schema.js` — Defaults, path/tag normalizers, and `normalizePluginData(raw)`.
- `apps/obsidian-standard-archive/src/settings-schema.test.js` — Unit tests for defaults and normalization.
- `apps/obsidian-standard-archive/src/features/engine/evaluator.js` — Pure domain engine: activity timestamp, archived detection, immunity checks, ordered rule evaluation, destination template rendering, collision-safe naming, wake destination resolution, and frontmatter transforms.
- `apps/obsidian-standard-archive/src/features/engine/evaluator.test.js` — Unit tests covering all precedence rules, templates, collisions, tags, and frontmatter helpers.
- `apps/obsidian-standard-archive/src/features/activity/index.js` — `ActivityTracker` listening to `file-open`, `rename`, and `delete` with in-flight guards and debounced persistence.
- `apps/obsidian-standard-archive/src/features/activity/index.test.js` — Unit tests for ledger tracking, rename/delete sync, in-flight suppression, and debounced save/flush.
- `apps/obsidian-standard-archive/src/features/archive/index.js` — `ArchiveService` executing vault scans, archive/wake/protect transactions, bounded `history` logging, periodic auto-sweep, and optional debounced auto-wake on edit.
- `apps/obsidian-standard-archive/src/features/archive/index.test.js` — Unit tests with a mocked Obsidian `app` covering archive, wake (in-archive and out-of-archive), protect, partial-failure sweep resilience, and in-flight lock release.
- `apps/obsidian-standard-archive/src/features/ui/banner.js` — `ArchivedBannerManager` injecting and cleaning up the quiet top banner across Reading View and Live Preview.
- `apps/obsidian-standard-archive/src/features/ui/modals.js` — `PreviewSweepModal` (dry-run list with checkboxes and Protect button) and `ConfirmProtectedArchiveModal` (manual archive immunity confirmation).
- `apps/obsidian-standard-archive/src/features/ui/styles.css` — Semantic CSS for the banner, modals, and settings rule editor.
- `apps/obsidian-standard-archive/src/features/settings/index.js` — `StandardArchiveSettingTab` (General, ordered Rules editor, Immunities).
- `apps/obsidian-standard-archive/src/main.js` — `StandardArchivePlugin` lifecycle, command registration, and feature wiring.

---

### Task 1: Plugin Scaffold, Settings Schema & Build Pipeline

**Files:**
- Create: `apps/obsidian-standard-archive/package.json`
- Create: `apps/obsidian-standard-archive/manifest.json`
- Create: `apps/obsidian-standard-archive/build.js`
- Create: `apps/obsidian-standard-archive/README.md`
- Create: `apps/obsidian-standard-archive/src/settings-schema.js`
- Create: `apps/obsidian-standard-archive/src/settings-schema.test.js`
- Create: `apps/obsidian-standard-archive/src/main.js`

**Interfaces:**
- Consumes: none.
- Produces in `src/settings-schema.js`:
  - `DEFAULT_SETTINGS`: `{ autoArchive: false, sweepIntervalHours: 6, archiveRoot: "Archive", defaultTemplate: "{root}/{YYYY}/{folder}", autoWakeOnEdit: false, protectPublished: true, protectRootFiles: true, excludedFolders: [], excludedTags: [], rules: [] }`
  - `MAX_HISTORY_ENTRIES`: `500`
  - `normalizeFolderPath(input: string) -> string` (trims, converts `\` to `/`, collapses slashes, strips leading/trailing `/`)
  - `normalizeTag(input: string) -> string` (trims, strips leading `#`, lowercases)
  - `normalizeRule(raw: object, index?: number) -> { id: string, name: string, enabled: boolean, folder: string, tag: string, inactiveDays: number, destination: string }`
  - `normalizePluginData(raw: unknown) -> { settings: Settings, activity: Record<string, { lastOpened: number }>, history: Array<HistoryEntry> }`

- [ ] **Step 1: Scaffold package metadata, manifest, build script, README, and minimal `src/main.js` stub**

Create `apps/obsidian-standard-archive/package.json` modeled on `apps/obsidian-standard-voice/package.json` with name `"obsidian-standard-archive"`, `"build": "node build.js && (command -v obsidian >/dev/null && obsidian vault=Atelier plugin:reload id=standard-archive || true)"`, `"test": "node --test src/**/*.test.js"`, `"check": "pnpm test && node --check src/main.js"`, and `devDependencies` matching `apps/obsidian-standard-voice/package.json` (`esbuild`, `obsidian`). Create `manifest.json` (`id: "standard-archive"`, `name: "Standard Archive"`, `version: "0.1.0"`, `minAppVersion: "1.6.0"`, `isDesktopOnly: false`), `build.js` (same esbuild + feature `styles.css` concatenation + deploy to `Atelier/.obsidian/plugins/standard-archive`, copying only `main.js`, `styles.css`, `manifest.json`), `README.md` (English, single-line paragraphs, project frontmatter), and a minimal `Plugin` subclass stub in `src/main.js`.

- [ ] **Step 2: Write the failing test in `apps/obsidian-standard-archive/src/settings-schema.test.js`**

```js
"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  DEFAULT_SETTINGS,
  normalizeFolderPath,
  normalizeTag,
  normalizeRule,
  normalizePluginData,
} = require("./settings-schema.js");

describe("settings-schema", () => {
  it("returns vault-agnostic defaults when raw data is empty", () => {
    const data = normalizePluginData(null);
    assert.deepEqual(data.settings, DEFAULT_SETTINGS);
    assert.equal(data.settings.autoArchive, false);
    assert.equal(data.settings.archiveRoot, "Archive");
    assert.equal(data.settings.defaultTemplate, "{root}/{YYYY}/{folder}");
    assert.deepEqual(data.settings.excludedFolders, []);
    assert.deepEqual(data.settings.excludedTags, []);
    assert.equal(data.settings.protectPublished, true);
    assert.equal(data.settings.protectRootFiles, true);
    assert.equal(data.settings.autoWakeOnEdit, false);
    assert.deepEqual(data.activity, {});
    assert.deepEqual(data.history, []);
  });

  it("normalizes folder paths, tags, and rule fields safely", () => {
    assert.equal(normalizeFolderPath(" /Projets//Garden/ "), "Projets/Garden");
    assert.equal(normalizeFolderPath("///"), "");
    assert.equal(normalizeTag(" #Famille/Séparation "), "famille/séparation");

    const rule = normalizeRule({
      name: "  Daily logs ",
      folder: "/Logs/",
      tag: "#Log",
      inactiveDays: 0,
      destination: " {root}/Chapitre {YY}/{folder} ",
    });
    assert.equal(rule.name, "Daily logs");
    assert.equal(rule.enabled, true);
    assert.equal(rule.folder, "Logs");
    assert.equal(rule.tag, "log");
    assert.equal(rule.inactiveDays, 1);
    assert.equal(rule.destination, "{root}/Chapitre {YY}/{folder}");
    assert.ok(rule.id.length > 0);
  });

  it("preserves activity ledger and history while sanitizing malformed entries", () => {
    const data = normalizePluginData({
      settings: {
        archiveRoot: "/Archive/",
        excludedFolders: [" /Kernel/ ", "", "Journal/"],
        excludedTags: ["#SOS", "", "Héritage"],
        sweepIntervalHours: -2,
        rules: [{ id: "r1", name: "Logs", folder: "Logs/", inactiveDays: 14 }],
      },
      activity: {
        "Logs/2026-11-01.md": { lastOpened: 1700000000000 },
        "bad.md": { lastOpened: "nope" },
      },
      history: [{ type: "archive", at: 1700000000000, from: "a.md", to: "Archive/a.md" }],
    });
    assert.equal(data.settings.archiveRoot, "Archive");
    assert.deepEqual(data.settings.excludedFolders, ["Kernel", "Journal"]);
    assert.deepEqual(data.settings.excludedTags, ["sos", "héritage"]);
    assert.equal(data.settings.sweepIntervalHours, 1);
    assert.equal(data.settings.rules.length, 1);
    assert.deepEqual(data.activity, { "Logs/2026-11-01.md": { lastOpened: 1700000000000 } });
    assert.equal(data.history.length, 1);
  });
});
```

- [ ] **Step 3: Run test to verify it fails**

Run: `node --test apps/obsidian-standard-archive/src/settings-schema.test.js`
Expected: FAIL with `Cannot find module './settings-schema.js'`.

- [ ] **Step 4: Implement `apps/obsidian-standard-archive/src/settings-schema.js`**

Export `DEFAULT_SETTINGS`, `MAX_HISTORY_ENTRIES` (`500`), `normalizeFolderPath(input)`, `normalizeTag(input)`, `normalizeRule(raw, index)`, and `normalizePluginData(raw)`. Ensure `DEFAULT_SETTINGS` is never mutated when returning fresh normalized data, clamp `inactiveDays` to an integer `>= 1` and `sweepIntervalHours` to a number `>= 1`, deduplicate `excludedFolders`/`excludedTags`, and filter out non-numeric `lastOpened` entries from `activity`.

- [ ] **Step 5: Run tests and install workspace link if needed**

Run: `pnpm --filter obsidian-standard-archive check`
Expected: PASS (3 tests passing, `src/main.js` syntax valid). If workspace package is not yet linked, run `pnpm install --offline` (or `pnpm install`) from repo root first so `esbuild` resolves cleanly.

- [ ] **Step 6: Commit**

```bash
git commit --only apps/obsidian-standard-archive/package.json apps/obsidian-standard-archive/manifest.json apps/obsidian-standard-archive/build.js apps/obsidian-standard-archive/README.md apps/obsidian-standard-archive/src/settings-schema.js apps/obsidian-standard-archive/src/settings-schema.test.js apps/obsidian-standard-archive/src/main.js -m "feat(standard-archive): scaffold plugin and settings schema"
```

---

### Task 2: Pure Archive Evaluator, Templates, Collisions & Frontmatter Helpers

**Files:**
- Create: `apps/obsidian-standard-archive/src/features/engine/evaluator.js`
- Create: `apps/obsidian-standard-archive/src/features/engine/evaluator.test.js`

**Interfaces:**
- Consumes from `src/settings-schema.js`: `normalizeFolderPath`, `normalizeTag`.
- Produces in `src/features/engine/evaluator.js`:
  - `DAY_MS`: `86_400_000`
  - `formatLocalIsoDate(date?: Date) -> string` (`"YYYY-MM-DD"` in local time)
  - `isPathInFolder(filePath: string, folderPath: string) -> boolean` (strict segment boundary check; empty `folderPath` matches everything)
  - `tagMatchesFilter(noteTag: string, filterTag: string) -> boolean` (normalized exact or nested subtag prefix match)
  - `extractFrontmatterTags(frontmatter: object | null | undefined) -> string[]` (normalized lowercase tags from `frontmatter.tags` only)
  - `getLastUsedMs(fileMtime: number, activityEntry?: { lastOpened?: number }) -> number`
  - `getArchivedStatus({ filePath, frontmatter, archiveRoot }) -> { isArchived: boolean, inArchiveRoot: boolean, archivedFrom: string | null, archivedAt: string | null }` (checks only `archiveRoot` path and frontmatter `archived_from` / frontmatter tag `archived`)
  - `findMatchingRule(note: NoteDescriptor, rules: Rule[]) -> Rule | null` (first enabled rule where folder prefix & tag filter match)
  - `findImmunity(note: NoteDescriptor, settings: Settings) -> { immune: boolean, reason: string | null }` (checks `archive: never/false`, `publish: true` when `protectPublished`, `excludedFolders`, `excludedTags`, `protectRootFiles`)
  - `evaluateNote(note: NoteDescriptor, settings: Settings, nowMs: number) -> { eligible: boolean, reason: string, rule: Rule | null, inactiveDays: number, thresholdDays: number | null, destinationPath: string | null }`
    where `NoteDescriptor` is `{ path: string, basename: string, extension?: string, folder: string, mtime: number, lastOpened?: number, isOpenInWorkspace?: boolean, frontmatter?: object | null, allTags?: string[] }`
  - `renderDestinationPath({ template, archiveRoot, folder, filename, date }) -> string` (replaces `{root}`, `{YYYY}`, `{YY}`, `{MM}`, `{folder}`, collapses empty `{folder}` cleanly without double or leading slashes)
  - `resolveCollisionFreePath(targetPath: string, existsFn: (candidate: string) => boolean, isoDate: string) -> string`
  - `resolveWakeDestination({ filePath, filename, frontmatter, archiveRoot, existsFn, isoDate }) -> { shouldMove: boolean, targetPath: string }`
  - `applyArchiveFrontmatter(fm: object, { archivedAt: string, archivedFrom: string }) -> void` (mutates `fm` in place as used inside `processFrontMatter`)
  - `clearArchiveFrontmatter(fm: object) -> void` (mutates `fm` in place, removes `archived_at`, `archived_from`, and frontmatter tag `archived` while preserving all other tags)

- [ ] **Step 1: Write the failing test in `apps/obsidian-standard-archive/src/features/engine/evaluator.test.js`**

```js
"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { DEFAULT_SETTINGS } = require("../../settings-schema.js");
const {
  DAY_MS,
  isPathInFolder,
  tagMatchesFilter,
  getLastUsedMs,
  getArchivedStatus,
  findImmunity,
  evaluateNote,
  renderDestinationPath,
  resolveCollisionFreePath,
  resolveWakeDestination,
  applyArchiveFrontmatter,
  clearArchiveFrontmatter,
} = require("./evaluator.js");

const NOW = new Date(2026, 10, 20, 12, 0, 0).getTime(); // 2026-11-20 local

describe("path and tag matching", () => {
  it("enforces folder segment boundaries (Review Focus #1)", () => {
    assert.equal(isPathInFolder("Projets/Foo.md", "Projets"), true);
    assert.equal(isPathInFolder("Projets/Sub/Bar.md", "Projets"), true);
    assert.equal(isPathInFolder("Projets-old/Foo.md", "Projets"), false);
    assert.equal(isPathInFolder("README.md", ""), true);
  });

  it("matches exact and nested subtags case-insensitively", () => {
    assert.equal(tagMatchesFilter("#Famille/Séparation", "famille"), true);
    assert.equal(tagMatchesFilter("famille", "#Famille"), true);
    assert.equal(tagMatchesFilter("familial", "famille"), false);
  });
});

describe("archived status and activity", () => {
  it("uses max(lastOpened, mtime) for last activity", () => {
    assert.equal(getLastUsedMs(1000, { lastOpened: 2000 }), 2000);
    assert.equal(getLastUsedMs(3000, { lastOpened: 2000 }), 3000);
    assert.equal(getLastUsedMs(3000, undefined), 3000);
  });

  it("detects archived status from archiveRoot and frontmatter only, ignoring inline tags", () => {
    assert.equal(
      getArchivedStatus({ filePath: "Archive/2026/a.md", frontmatter: {}, archiveRoot: "Archive" }).isArchived,
      true,
    );
    assert.equal(
      getArchivedStatus({
        filePath: "Projets/a.md",
        frontmatter: { tags: ["projet", "archived"] },
        archiveRoot: "Archive",
      }).isArchived,
      true,
    );
    assert.equal(
      getArchivedStatus({ filePath: "Projets/a.md", frontmatter: { tags: ["projet"] }, archiveRoot: "Archive" })
        .isArchived,
      false,
    );
  });
});

describe("destination templates and collisions", () => {
  it("renders templates cleanly with empty folder and dirty root (Review Focus #2)", () => {
    const date = new Date(2026, 10, 20);
    assert.equal(
      renderDestinationPath({
        template: "{root}/{YYYY}/{folder}",
        archiveRoot: "/Archive/",
        folder: "",
        filename: "Scratch.md",
        date,
      }),
      "Archive/2026/Scratch.md",
    );
    assert.equal(
      renderDestinationPath({
        template: "{root}/Chapitre {YY}/{folder}",
        archiveRoot: "Archive",
        folder: "Projets/Garden",
        filename: "Idea.md",
        date,
      }),
      "Archive/Chapitre 26/Projets/Garden/Idea.md",
    );
  });

  it("appends date and numeric suffixes without overwriting existing files", () => {
    const existing = new Set([
      "Archive/2026/Idea.md",
      "Archive/2026/Idea (2026-11-20).md",
    ]);
    assert.equal(
      resolveCollisionFreePath("Archive/2026/Idea.md", (p) => existing.has(p), "2026-11-20"),
      "Archive/2026/Idea (2026-11-20-2).md",
    );
  });
});

describe("frontmatter transforms", () => {
  it("handles missing, string, mixed-case, and #-prefixed YAML tags (Review Focus #3)", () => {
    const fmMissing = {};
    applyArchiveFrontmatter(fmMissing, { archivedAt: "2026-11-20", archivedFrom: "Logs" });
    assert.deepEqual(fmMissing, { archived_at: "2026-11-20", archived_from: "Logs", tags: ["archived"] });

    const fmScalar = { tags: "#Projet" };
    applyArchiveFrontmatter(fmScalar, { archivedAt: "2026-11-20", archivedFrom: "Projets" });
    assert.deepEqual(fmScalar.tags, ["Projet", "archived"]);

    const fmDup = { tags: ["Projet", "#Archived"] };
    applyArchiveFrontmatter(fmDup, { archivedAt: "2026-11-20", archivedFrom: "Projets" });
    assert.equal(fmDup.tags.length, 2);

    clearArchiveFrontmatter(fmScalar);
    assert.equal(fmScalar.archived_at, undefined);
    assert.equal(fmScalar.archived_from, undefined);
    assert.deepEqual(fmScalar.tags, ["Projet"]);
  });
});

describe("rule evaluation and precedence", () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    excludedFolders: ["Journal", "Kernel"],
    excludedTags: ["sos", "héritage"],
    rules: [
      { id: "logs", name: "Logs", enabled: true, folder: "Logs", tag: "", inactiveDays: 14, destination: "" },
      { id: "projets", name: "Projets", enabled: true, folder: "Projets", tag: "projet", inactiveDays: 60, destination: "{root}/Chapitre {YY}/{folder}" },
    ],
  };

  it("skips open files, already-archived files, and immunities", () => {
    const oldMtime = NOW - 90 * DAY_MS;
    assert.equal(
      evaluateNote({ path: "Logs/a.md", basename: "a", folder: "Logs", mtime: oldMtime, isOpenInWorkspace: true }, settings, NOW).eligible,
      false,
    );
    assert.equal(
      evaluateNote({ path: "Logs/a.md", basename: "a", folder: "Logs", mtime: oldMtime, frontmatter: { archive: "never" } }, settings, NOW).eligible,
      false,
    );
    assert.equal(
      evaluateNote({ path: "Logs/a.md", basename: "a", folder: "Logs", mtime: oldMtime, frontmatter: { publish: true } }, settings, NOW).eligible,
      false,
    );
    assert.equal(
      evaluateNote({ path: "Logs/a.md", basename: "a", folder: "Logs", mtime: oldMtime, allTags: ["#sos"] }, settings, NOW).eligible,
      false,
    );
    assert.equal(
      findImmunity({ path: "README.md", basename: "README", folder: "", mtime: oldMtime, frontmatter: {} }, settings).immune,
      true,
    );
  });

  it("lets explicit per-note archive: <N> bypass excludedFolders, protectRootFiles, and opt-in rules while keeping protectPublished", () => {
    const res = evaluateNote(
      { path: "Journal/temp.md", basename: "temp", folder: "Journal", mtime: NOW - 10 * DAY_MS, frontmatter: { archive: 7 } },
      settings,
      NOW,
    );
    assert.equal(res.eligible, true);
    assert.equal(res.thresholdDays, 7);
    assert.equal(res.destinationPath, "Archive/2026/Journal/temp.md");

    const pub = evaluateNote(
      { path: "Journal/pub.md", basename: "pub", folder: "Journal", mtime: NOW - 10 * DAY_MS, frontmatter: { archive: 7, publish: true } },
      settings,
      NOW,
    );
    assert.equal(pub.eligible, false);
  });

  it("evaluates first matching enabled rule and checks inactivity threshold", () => {
    const recent = evaluateNote(
      { path: "Logs/2026-11-15.md", basename: "2026-11-15", folder: "Logs", mtime: NOW - 30 * DAY_MS, lastOpened: NOW - 2 * DAY_MS },
      settings,
      NOW,
    );
    assert.equal(recent.eligible, false);

    const stale = evaluateNote(
      { path: "Projets/Garden/Idea.md", basename: "Idea", folder: "Projets/Garden", mtime: NOW - 65 * DAY_MS, allTags: ["#projet/garden"] },
      settings,
      NOW,
    );
    assert.equal(stale.eligible, true);
    assert.equal(stale.rule.id, "projets");
    assert.equal(stale.destinationPath, "Archive/Chapitre 26/Projets/Garden/Idea.md");
  });
});

describe("wake destination resolution", () => {
  it("restores inside-archive notes to archived_from or vault root, and keeps outside-archive notes in place", () => {
    const inArchive = resolveWakeDestination({
      filePath: "Archive/2026/Projets/Idea.md",
      filename: "Idea.md",
      frontmatter: { archived_from: "Projets" },
      archiveRoot: "Archive",
      existsFn: () => false,
      isoDate: "2026-11-20",
    });
    assert.deepEqual(inArchive, { shouldMove: true, targetPath: "Projets/Idea.md" });

    const legacy = resolveWakeDestination({
      filePath: "Archive/2026/Old.md",
      filename: "Old.md",
      frontmatter: {},
      archiveRoot: "Archive",
      existsFn: () => false,
      isoDate: "2026-11-20",
    });
    assert.deepEqual(legacy, { shouldMove: true, targetPath: "Old.md" });

    const movedManually = resolveWakeDestination({
      filePath: "Projets/NewHome/Idea.md",
      filename: "Idea.md",
      frontmatter: { archived_from: "Projets/OldHome", tags: ["archived"] },
      archiveRoot: "Archive",
      existsFn: () => false,
      isoDate: "2026-11-20",
    });
    assert.deepEqual(movedManually, { shouldMove: false, targetPath: "Projets/NewHome/Idea.md" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test apps/obsidian-standard-archive/src/features/engine/evaluator.test.js`
Expected: FAIL with `Cannot find module './evaluator.js'`.

- [ ] **Step 3: Implement `apps/obsidian-standard-archive/src/features/engine/evaluator.js`**

Implement all exported functions matching the Interfaces block and spec Section 2–5 precedence exactly. Keep every function pure (no Obsidian imports, no `Date.now()` hidden inside pure functions where `nowMs`/`date` is passed). Ensure `findImmunity` returns a human-readable English `reason` string (e.g. `"Protected by frontmatter (archive: never)"`, `"Published note (publish: true)"`, `"Excluded folder: Journal"`, `"Excluded tag: #sos"`, `"Vault root file protection is enabled"`) so `ConfirmProtectedArchiveModal` can display it verbatim.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter obsidian-standard-archive test`
Expected: PASS (all schema and evaluator tests pass).

- [ ] **Step 5: Commit**

```bash
git commit --only apps/obsidian-standard-archive/src/features/engine/evaluator.js apps/obsidian-standard-archive/src/features/engine/evaluator.test.js -m "feat(standard-archive): add pure archive evaluator and frontmatter helpers"
```

---

### Task 3: Activity Tracker & Archive Service (Execution, Wake-Up, Auto-Sweep & History)

**Files:**
- Create: `apps/obsidian-standard-archive/src/features/activity/index.js`
- Create: `apps/obsidian-standard-archive/src/features/activity/index.test.js`
- Create: `apps/obsidian-standard-archive/src/features/archive/index.js`
- Create: `apps/obsidian-standard-archive/src/features/archive/index.test.js`

**Interfaces:**
- Consumes from `src/settings-schema.js`: `MAX_HISTORY_ENTRIES`, `normalizeFolderPath`.
- Consumes from `src/features/engine/evaluator.js`: `formatLocalIsoDate`, `getArchivedStatus`, `findMatchingRule`, `findImmunity`, `evaluateNote`, `renderDestinationPath`, `resolveCollisionFreePath`, `resolveWakeDestination`, `applyArchiveFrontmatter`, `clearArchiveFrontmatter`.
- Produces in `src/features/activity/index.js`:
  - `class ActivityTracker(app, plugin, options?)`:
    - `load() -> void` (registers `workspace.on("file-open")`, `vault.on("rename")`, `vault.on("delete")`)
    - `unload() -> Promise<void>` (flushes pending debounced save timer)
    - `markInFlight(path: string) -> void`, `unmarkInFlight(path: string) -> void`, `isInFlight(path: string) -> boolean`
    - `recordOpen(filePath: string, nowMs?: number) -> void` (ignores paths in-flight or non-`.md`; updates `plugin.data.activity[filePath] = { lastOpened }`; schedules debounced `plugin.savePluginData()`)
    - `handleRename(oldPath: string, newPath: string) -> void`
    - `handleDelete(filePath: string) -> void`
    - `getEntry(filePath: string) -> { lastOpened: number } | undefined`
- Produces in `src/features/archive/index.js`:
  - `class ArchiveService(app, plugin, activityTracker, options?)`:
    - `load() -> void` (schedules startup delayed sweep + periodic interval when `autoArchive` enabled; listens to `vault.on("modify")` for optional debounced `autoWakeOnEdit`)
    - `unload() -> void` (clears timers)
    - `rescheduleAutoSweep() -> void` (called by Settings when `autoArchive` or `sweepIntervalHours` changes)
    - `collectCandidates(nowMs?: number) -> Array<{ file: TFile, rule: Rule | null, inactiveDays: number, thresholdDays: number, destinationPath: string }>`
    - `checkManualArchive(file: TFile) -> { alreadyArchived: boolean, immunity: { immune: boolean, reason: string | null }, destinationPath: string, rule: Rule | null }`
    - `archiveFile(file: TFile, { destinationPath?: string, ruleId?: string | null, nowMs?: number }) -> Promise<{ from: string, to: string }>`
    - `wakeFile(file: TFile, { nowMs?: number }) -> Promise<{ moved: boolean, from: string, to: string }>`
    - `protectFile(file: TFile) -> Promise<void>` (sets `archive: "never"` via `processFrontMatter`)
    - `runSweep({ files?: Array<{ file, destinationPath, ruleId }>, silentWhenEmpty?: boolean, nowMs?: number }) -> Promise<{ archived: Array<{ from, to }>, failed: Array<{ path, error }> }>`

- [ ] **Step 1: Write failing tests for `ActivityTracker` and `ArchiveService`**

In `src/features/activity/index.test.js`, test:
- `recordOpen` writes `lastOpened` to `plugin.data.activity`, skips non-`.md` files, and skips paths marked `inFlight` (Review Focus #4).
- `handleRename` moves the ledger key from `oldPath` to `newPath`; `handleDelete` removes it.
- Debounced save coalesces multiple opens into a single `savePluginData()` call and `unload()` flushes immediately.

In `src/features/archive/index.test.js`, build a lightweight in-memory mock Obsidian `app` (`vault`, `fileManager`, `metadataCache`, `workspace`) that emits `modify` and `rename` synchronously when `processFrontMatter`/`renameFile` run, and test:
- `archiveFile` creates missing parent folders recursively, updates frontmatter (`archived_at`, `archived_from`, `tags` includes `archived`), calls `renameFile`, suppresses self-induced `modify`/`rename` via `inFlight`, releases `inFlight` in `finally`, and appends a `{ type: "archive", ... }` entry to `history` (Review Focus #4).
- `wakeFile` on an archived file inside `Archive/` removes `archived_at`/`archived_from`/`archived`, moves back to `archived_from`, refreshes `activity[targetPath].lastOpened`, and logs `{ type: "wake", ... }`; on a file outside `Archive/`, clears frontmatter in place without calling `renameFile`.
- `runSweep` continues when one `renameFile` throws, releasing `inFlight` and returning both `archived` and `failed` arrays (Review Focus #5).
- `history` is capped at `MAX_HISTORY_ENTRIES` (`500`).
- `protectFile` writes `archive: "never"` via `processFrontMatter`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test apps/obsidian-standard-archive/src/features/activity/index.test.js apps/obsidian-standard-archive/src/features/archive/index.test.js`
Expected: FAIL with `Cannot find module`.

- [ ] **Step 3: Implement `ActivityTracker` (`src/features/activity/index.js`) and `ArchiveService` (`src/features/archive/index.js`)**

For `ArchiveService`:
- Guard `ensureParentFolder(destPath)` by creating each missing path segment from top down via `app.vault.getAbstractFileByPath` / `app.vault.createFolder` (ignoring "Folder already exists" race errors).
- Wrap every archive/wake transaction in `try { markInFlight(oldPath); markInFlight(targetPath); ... } finally { unmarkInFlight(oldPath); unmarkInFlight(targetPath); }`.
- Resolve `allTags` from `metadataCache.getFileCache(file)` (combining frontmatter `tags` and inline `cache.tags.map(t => t.tag)` cleanly so it works identically in Obsidian and in tests without needing `obsidian.getAllTags` at import time).
- For `autoWakeOnEdit`: when enabled, listen to `vault.on("modify")` for `.md` files; ignore if `activityTracker.isInFlight(file.path)` or if the note is not inside `archiveRoot`; debounce by 2 seconds per file path before calling `wakeFile(file)`.
- Never depend on Node built-ins; use only standard JS + Obsidian APIs.

- [ ] **Step 4: Run all tests to verify they pass**

Run: `pnpm --filter obsidian-standard-archive test`
Expected: PASS across schema, evaluator, activity, and archive service suites.

- [ ] **Step 5: Commit**

```bash
git commit --only apps/obsidian-standard-archive/src/features/activity/index.js apps/obsidian-standard-archive/src/features/activity/index.test.js apps/obsidian-standard-archive/src/features/archive/index.js apps/obsidian-standard-archive/src/features/archive/index.test.js -m "feat(standard-archive): implement activity tracker and archive service"
```

---

### Task 4: UI Layer — Archived Banner, Preview & Confirmation Modals, Settings Tab & Plugin Wiring

**Files:**
- Create: `apps/obsidian-standard-archive/src/features/ui/banner.js`
- Create: `apps/obsidian-standard-archive/src/features/ui/modals.js`
- Create: `apps/obsidian-standard-archive/src/features/ui/styles.css`
- Create: `apps/obsidian-standard-archive/src/features/settings/index.js`
- Modify: `apps/obsidian-standard-archive/src/main.js`

**Interfaces:**
- Consumes from `src/settings-schema.js`: `normalizePluginData`, `normalizeRule`, `normalizeFolderPath`, `normalizeTag`.
- Consumes from `src/features/engine/evaluator.js`: `getArchivedStatus`, `resolveWakeDestination`, `formatLocalIsoDate`.
- Consumes from `src/features/activity/index.js`: `ActivityTracker`.
- Consumes from `src/features/archive/index.js`: `ArchiveService`.
- Produces:
  - `ArchivedBannerManager(app, plugin, archiveService)` with `load()`, `unload()`, `refreshAll()`.
  - `PreviewSweepModal(app, archiveService, candidates)` showing eligible notes with checkbox (checked by default), rule name, days inactive, `from -> to` path, per-row `Protect` button (calls `archiveService.protectFile(file)` and removes the row live), and primary `Archive selected (N)` button.
  - `ConfirmProtectedArchiveModal(app, { file, reason, destinationPath, onConfirm })` displaying the exact immunity reason with `Cancel` and `Archive anyway`.
  - `StandardArchiveSettingTab(app, plugin)` exposing:
    - **General:** Auto-archive toggle (off by default), Sweep interval (hours), Archive root folder, Default destination template (with placeholder hint `{root}`, `{YYYY}`, `{YY}`, `{MM}`, `{folder}`), Auto-wake on edit toggle (off by default), plus a quick `Preview archive sweep` button.
    - **Rules:** ordered list of rules with inline/collapsible editor for `name`, `enabled`, `folder`, `tag`, `inactiveDays`, `destination`, move up/down buttons, delete button, and `Add rule` button.
    - **Immunities:** `Excluded folders` (visible list with add/remove or clean newline textarea), `Excluded tags` (visible list with add/remove or clean newline textarea), `Protect published notes (publish: true)` toggle, `Protect vault-root files` toggle.
  - `StandardArchivePlugin` in `src/main.js` registering the 5 exact Command Palette commands from the spec:
    1. `Preview archive sweep`
    2. `Run archive sweep now`
    3. `Archive current note now`
    4. `Wake up current note`
    5. `Protect current note from archiving`

- [ ] **Step 1: Implement `src/features/ui/banner.js` and `src/features/ui/styles.css`**

Render a single quiet `.stnd-archive-banner` inside each archived Markdown leaf's `.view-content` header region (updating in place on `file-open`, `layout-change`, and `metadataCache.on("changed")` so duplicate banners can never accumulate, and removing every `.stnd-archive-banner` on `unload()`). Handle all three states from Spec Section 5:
- Inside `archiveRoot` with `archived_from`: `Archived on <date> · from <archived_from>` + `[Wake up]` button.
- Inside `archiveRoot` without `archived_from`: `Archived` + `[Wake up]` button with `aria-label` / tooltip showing destination (vault root).
- Outside `archiveRoot` (dragged out or tagged in place): `Marked as archived` + `[Clear archived status]` button.

Style `.stnd-archive-banner`, modals, and settings rule cards in `src/features/ui/styles.css` using Obsidian CSS variables (`--background-secondary`, `--background-modifier-border`, `--text-muted`, `--text-normal`, `--interactive-accent`, `--radius-s`, `--radius-m`) with zero hardcoded colors.

- [ ] **Step 2: Implement `src/features/ui/modals.js` and `src/features/settings/index.js`**

Implement `PreviewSweepModal` and `ConfirmProtectedArchiveModal` extending Obsidian's `Modal`, and `StandardArchiveSettingTab` extending `PluginSettingTab`. Ensure toggling `autoArchive` or changing `sweepIntervalHours` calls `this.plugin.archiveService.rescheduleAutoSweep()`, and changing `archiveRoot` calls `this.plugin.bannerManager.refreshAll()`.

- [ ] **Step 3: Wire everything together in `src/main.js`**

Load normalized data via `normalizePluginData(await this.loadData())`, instantiate `ActivityTracker`, `ArchiveService`, `ArchivedBannerManager`, and `StandardArchiveSettingTab`, register all 5 commands (handling empty active file, already-archived notice, immunity confirmation modal, and summary `Notice` cleanly), and tear down cleanly in `onunload()`.

- [ ] **Step 4: Run checks and build the bundle**

Run: `pnpm --filter obsidian-standard-archive check && pnpm --filter obsidian-standard-archive build`
Expected: All `node --test` tests pass, `node --check src/main.js` passes, `esbuild` writes `main.js` and `styles.css`, and deploys to `Atelier/.obsidian/plugins/standard-archive/`.

- [ ] **Step 5: Commit**

```bash
git commit --only apps/obsidian-standard-archive/src/features/ui/banner.js apps/obsidian-standard-archive/src/features/ui/modals.js apps/obsidian-standard-archive/src/features/ui/styles.css apps/obsidian-standard-archive/src/features/settings/index.js apps/obsidian-standard-archive/src/main.js apps/obsidian-standard-archive/main.js apps/obsidian-standard-archive/styles.css -m "feat(standard-archive): add UI banner, modals, settings tab, and plugin wiring"
```

---

### Task 5: Configure Atelier Instance, Verify Build & Live Reload in Obsidian

**Files:**
- Modify (local vault only, never committed to git): `/Users/francisfontaine/Documents/Atelier/.obsidian/plugins/standard-archive/data.json`
- Modify: `apps/obsidian-standard-archive/README.md` (verify docs match implemented commands/settings verbatim)

**Interfaces:**
- Consumes: built plugin deployed in `Atelier/.obsidian/plugins/standard-archive/` and `obsidian` CLI.
- Produces: enabled plugin in `Atelier` with Francis's vault-specific exclusions visible in Settings and `autoArchive: false` ready for safe dry-run testing.

- [ ] **Step 1: Seed Francis's local `Atelier` instance `data.json` (only if not already present)**

Write `/Users/francisfontaine/Documents/Atelier/.obsidian/plugins/standard-archive/data.json` with `autoArchive: false`, `archiveRoot: "Archive"`, `defaultTemplate: "{root}/Chapitre {YY}/{folder}"`, `excludedFolders: ["Kernel", "Journal", "Plateforme"]`, `excludedTags: ["sos", "héritage", "boussole"]`, `protectPublished: true`, `protectRootFiles: true`, `autoWakeOnEdit: false`, `rules: []`, `activity: {}`, `history: []`.

- [ ] **Step 2: Enable and reload the plugin in Obsidian `Atelier` and verify zero load errors**

Run: `pnpm --filter obsidian-standard-archive build` and `obsidian vault=Atelier plugin:enable id=standard-archive` (or `plugin:reload id=standard-archive`), then verify `obsidian vault=Atelier plugins:enabled` includes `standard-archive`.

- [ ] **Step 3: Run full verification checks across plugin and repo**

Run:
- `pnpm --filter obsidian-standard-archive check`
- `pnpm --filter obsidian-standard-archive build`
- Confirm `git status` shows no unintended modified files outside `apps/obsidian-standard-archive/` and `docs/superpowers/`.

- [ ] **Step 4: Commit approved spec, plan, and any README doc sync**

```bash
git commit --only docs/superpowers/specs/2026-11-20-obsidian-standard-archive-design.md docs/superpowers/plans/2026-11-20-obsidian-standard-archive.md apps/obsidian-standard-archive/README.md -m "docs(standard-archive): record approved Phase 1 spec and implementation plan"
```
