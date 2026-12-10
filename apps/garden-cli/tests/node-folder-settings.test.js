import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createNodeFolder } from "../src/node-folder.js";
import { formatStamp } from "../src/engine/attachments.js";

const folder = (config) => {
  const dir = mkdtempSync(join(tmpdir(), "garden-settings-"));
  if (config !== undefined) {
    mkdirSync(join(dir, ".garden"), { recursive: true });
    writeFileSync(join(dir, ".garden/config.json"), typeof config === "string" ? config : JSON.stringify(config));
  }
  return createNodeFolder(dir);
};

test("the folder's own settings say where its files go and how they are named", async () => {
  const f = folder({ attachments: { dir: "Workbench/attachments", stamp: "YYMMDD_HHmm" } });
  assert.deepEqual(await f.attachmentSettings(), { dir: "Workbench/attachments", stamp: "YYMMDD_HHmm" });
});

test("no settings, broken settings, or 'beside the note': no folder and no prefix", async () => {
  assert.deepEqual(await folder().attachmentSettings(), { dir: null, stamp: null });
  assert.deepEqual(await folder("{ nope").attachmentSettings(), { dir: null, stamp: null });
  assert.deepEqual(await folder({ attachments: { dir: "./files" } }).attachmentSettings(), { dir: null, stamp: null });
  assert.deepEqual(await folder({ attachments: { dir: "/Media/" } }).attachmentSettings(), { dir: "Media", stamp: null });
});

test("a date is written in the editor's format", () => {
  assert.equal(formatStamp("YYMMDD_HHmm", new Date(2026, 11, 9, 15, 39)), "261209_1539");
  assert.equal(formatStamp("YYYY-MM-DD", new Date(2026, 0, 5)), "2026-01-05");
});
