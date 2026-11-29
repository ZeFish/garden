import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { inspectGardenSync, parseFrontmatter } from "../src/commands/sync.js";

test("parseFrontmatter parses publish and garden-url", () => {
  const fm = parseFrontmatter(`---
title: "My Note"
publish: true
garden-url: https://standard.garden/@francis/my-note
---
# Hello`);
  assert.equal(fm.title, "My Note");
  assert.equal(fm.publish, true);
  assert.equal(fm["garden-url"], "https://standard.garden/@francis/my-note");
});

test("inspectGardenSync classifies synced, pending, unpublishedOnline, and orphanedOnline", () => {
  const dir = mkdtempSync(join(tmpdir(), "stnd-sync-test-"));
  try {
    mkdirSync(join(dir, ".obsidian", "plugins", "standard-garden"), {
      recursive: true,
    });
    mkdirSync(join(dir, "Excluded"), { recursive: true });

    writeFileSync(
      join(dir, ".obsidian", "plugins", "standard-garden", "data.json"),
      JSON.stringify({
        apiUsername: "francis",
        apiUrl: "https://standard.garden/api",
        excludedFolders: "Excluded",
        onlineLedger: {
          id1: { slug: "synced", title: "Synced", path: "Synced.md" },
          id2: { slug: "unpub", title: "Unpub", path: "Unpub.md" },
          id3: { slug: "gone", title: "Gone", path: "Deleted.md" },
        },
      }),
    );

    writeFileSync(
      join(dir, "Synced.md"),
      "---\npublish: true\ngarden-url: https://standard.garden/@francis/synced\n---\n# Synced\n",
    );
    writeFileSync(
      join(dir, "Pending.md"),
      "---\npublish: true\n---\n# Pending\n",
    );
    writeFileSync(
      join(dir, "Unpub.md"),
      "---\npublish: false\n---\n# Unpub\n",
    );
    writeFileSync(
      join(dir, "Excluded", "Ignored.md"),
      "---\npublish: true\n---\n# Ignored\n",
    );

    const report = inspectGardenSync(dir);
    assert.equal(report.counts.synced, 1);
    assert.equal(report.counts.pending, 1);
    assert.equal(report.counts.unpublishedOnline, 1);
    assert.equal(report.counts.orphanedOnline, 1);
    assert.equal(report.pending[0].path, "Pending.md");
    assert.equal(report.unpublishedOnline[0].path, "Unpub.md");
    assert.equal(report.orphanedOnline[0].path, "Deleted.md");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
