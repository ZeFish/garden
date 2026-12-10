const test = require("node:test");
const assert = require("node:assert/strict");
const { attachmentSettings, mirrorSettings } = require("./obsidian-folder.js");

const app = (config, chisel, files = {}) => ({
  vault: {
    getConfig: (k) => config[k],
    adapter: {
      exists: async (p) => p in files,
      read: async (p) => files[p],
      write: async (p, t) => void (files[p] = t),
      mkdir: async (p) => void (files[p] = null),
    },
  },
  plugins: { plugins: chisel ? { "standard-chisel": { settings: { mediaManager: chisel } } } : {} },
});

test("the vault's attachment folder and the Chisel date prefix are what comes down with a note", () => {
  const a = app({ attachmentFolderPath: "Workbench/attachments" }, { enableSmartRename: true, timestampFormat: "YYMMDD_HHmm" });
  assert.deepEqual(attachmentSettings(a), { dir: "Workbench/attachments", stamp: "YYMMDD_HHmm" });
});

test("beside the note, or no prefix plugin: no folder, no prefix", () => {
  assert.deepEqual(attachmentSettings(app({ attachmentFolderPath: "./" })), { dir: null, stamp: null });
});

test("the settings are written for the command line tool, and only when they changed", async () => {
  const files = {};
  const a = app({ attachmentFolderPath: "Media" }, { enableSmartRename: true, timestampFormat: "YYMMDD" }, files);
  await mirrorSettings(a);
  assert.deepEqual(JSON.parse(files[".garden/config.json"]), { attachments: { dir: "Media", stamp: "YYMMDD" } });
  const before = files[".garden/config.json"];
  await mirrorSettings(a);
  assert.equal(files[".garden/config.json"], before);
});
