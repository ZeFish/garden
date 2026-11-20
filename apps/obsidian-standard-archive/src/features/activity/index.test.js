"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { ActivityTracker } = require("./index.js");

function createStubPlugin() {
  let saveCalls = 0;
  return {
    data: { activity: {}, history: [], settings: {} },
    registerEvent() {},
    async savePluginData() {
      saveCalls += 1;
    },
    get saveCalls() {
      return saveCalls;
    },
  };
}

describe("ActivityTracker", () => {
  it("records lastOpened for markdown files and skips non-markdown or in-flight paths (Review Focus #4)", () => {
    const plugin = createStubPlugin();
    const tracker = new ActivityTracker({}, plugin, { saveDelayMs: 50 });

    tracker.recordOpen("Projets/Idea.md", 1000);
    assert.deepEqual(tracker.getEntry("Projets/Idea.md"), { lastOpened: 1000 });

    tracker.recordOpen("Assets/photo.png", 2000);
    assert.equal(tracker.getEntry("Assets/photo.png"), undefined);

    tracker.markInFlight("Projets/Moving.md");
    tracker.recordOpen("Projets/Moving.md", 3000);
    assert.equal(tracker.getEntry("Projets/Moving.md"), undefined);

    tracker.unmarkInFlight("Projets/Moving.md");
    tracker.recordOpen("Projets/Moving.md", 4000);
    assert.deepEqual(tracker.getEntry("Projets/Moving.md"), { lastOpened: 4000 });
  });

  it("moves ledger entries on rename and removes them on delete", () => {
    const plugin = createStubPlugin();
    const tracker = new ActivityTracker({}, plugin, { saveDelayMs: 50 });

    tracker.recordOpen("Projets/Old.md", 1000);
    tracker.handleRename("Projets/Old.md", "Projets/New.md");
    assert.equal(tracker.getEntry("Projets/Old.md"), undefined);
    assert.deepEqual(tracker.getEntry("Projets/New.md"), { lastOpened: 1000 });

    tracker.handleDelete("Projets/New.md");
    assert.equal(tracker.getEntry("Projets/New.md"), undefined);
  });

  it("coalesces saves via debounce and flushes immediately on unload", async () => {
    const plugin = createStubPlugin();
    const tracker = new ActivityTracker({}, plugin, { saveDelayMs: 5000 });

    tracker.recordOpen("a.md", 1000);
    tracker.recordOpen("b.md", 2000);
    tracker.recordOpen("c.md", 3000);
    assert.equal(plugin.saveCalls, 0);

    await tracker.unload();
    assert.equal(plugin.saveCalls, 1);
  });
});
