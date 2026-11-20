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
    assert.equal(data.activity["Logs/2026-11-01.md"].lastOpened, 1700000000000);
    assert.equal(data.history.length, 1);
  });

  it("clamps sweepIntervalHours to prevent 32-bit setInterval overflow", () => {
    const data = normalizePluginData({
      settings: { sweepIntervalHours: 720 },
    });
    assert.equal(data.settings.sweepIntervalHours, 596);
  });
});
