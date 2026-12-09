"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { SyncJournal, formatJournalLine, trimJournal, lastLines } = require("./journal");

describe("sync journal", () => {
  it("writes one tab-separated line per event, event upper-cased", () => {
    const line = formatJournalLine(Date.UTC(2026, 11, 9, 12, 0, 0), "refused", "Architecture", "stale");
    assert.equal(line, "2026-12-09T12:00:00.000Z\tREFUSED\tArchitecture\tstale");
  });

  it("keeps a field's tabs and newlines from breaking the line", () => {
    const line = formatJournalLine(0, "failed", "a\tb\nc", "x\r\ny");
    assert.equal(line.split("\n").length, 1);
    assert.equal(line.split("\t").length, 4);
  });

  it("trims to the newest lines, starting on a whole line", () => {
    const text = Array.from({ length: 100 }, (_, i) => `line-${i}`).join("\n") + "\n";
    const out = trimJournal(text, 200);
    assert.ok(out.length <= 100 + 1);
    assert.ok(out.startsWith("line-"));
    assert.ok(out.trimEnd().endsWith("line-99"));
    assert.equal(trimJournal("short\n", 200), "short\n");
  });

  it("returns the last N lines", () => {
    assert.deepEqual(lastLines("a\nb\nc\nd\n", 2), ["c", "d"]);
    assert.deepEqual(lastLines("", 5), []);
  });

  it("appends through the adapter, in order, and never throws when the write fails", async () => {
    const files = new Map();
    const adapter = {
      exists: async (p) => files.has(p),
      stat: async (p) => ({ size: files.get(p).length }),
      read: async (p) => files.get(p),
      write: async (p, t) => files.set(p, t),
      append: async (p, t) => files.set(p, files.get(p) + t),
    };
    const journal = new SyncJournal({ vault: { adapter } }, ".obsidian/plugins/standard-garden");
    journal.log("published", "A");
    journal.log("failed", "B", "boom");
    await journal.log("refused", "C", "stale");
    const lines = (await journal.tail()).map((l) => l.split("\t")[1]);
    assert.deepEqual(lines, ["PUBLISHED", "FAILED", "REFUSED"]);

    const broken = new SyncJournal({ vault: { adapter: { exists: async () => { throw new Error("disk"); } } } }, "x");
    await assert.doesNotReject(broken.log("published", "A"));
  });
});
