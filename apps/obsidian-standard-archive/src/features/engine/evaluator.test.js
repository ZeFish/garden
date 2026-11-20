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

  it("cleans and migrates singular YAML tag: field on archive and wake", () => {
    const fmSingularArchived = { tag: "archived", archived_at: "2026-11-20", archived_from: "Logs" };
    clearArchiveFrontmatter(fmSingularArchived);
    assert.equal(fmSingularArchived.tag, undefined);
    assert.equal(fmSingularArchived.tags, undefined);
    assert.equal(
      getArchivedStatus({ filePath: "Logs/a.md", frontmatter: fmSingularArchived, archiveRoot: "Archive" }).isArchived,
      false,
    );

    const fmSingularProjet = { tag: "projet" };
    applyArchiveFrontmatter(fmSingularProjet, { archivedAt: "2026-11-20", archivedFrom: "Projets" });
    assert.equal(fmSingularProjet.tag, undefined);
    assert.deepEqual(fmSingularProjet.tags, ["projet", "archived"]);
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
