import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { wantsPublish, runAutoSync } from "../src/autosync.js";
import { planSync } from "../src/core/index.js";
import { fileNameForSlug } from "../src/core/index.js";
import { publishState } from "../src/core/index.js";

const PAST = Date.parse("2026-12-01T10:00:00Z");
const FUTURE = Date.parse("2026-12-09T10:00:00Z");
const local = (o) => ({ rel: "a.md", fm: { publish: true, visibility: "public" }, mtimeMs: PAST, slug: "a", shortId: null, title: "A", ...o });
const online = (o) => ({ nano_id: "n1", slug: "a", title: "A", updated_at: new Date(PAST).toISOString(), ...o });

test("synced: publish true, or any publish date; never publish: false or absent", () => {
  assert.equal(wantsPublish({ publish: true, visibility: "public" }), true);
  assert.equal(wantsPublish({ publish: "2026-01-01", visibility: "public" }, "2026-12-09"), true);
  assert.equal(wantsPublish({ publish: "2027-01-01", visibility: "public" }, "2026-12-09"), true);
  assert.equal(wantsPublish({ publish: false }), false);
  assert.equal(wantsPublish({}), false);
});

test("a publishing note that is not online is a create", () => {
  assert.deepEqual(planSync([local({})], []).map((a) => a.action), ["create"]);
});

test("a note newer than its online copy is an update; equal is up to date", () => {
  assert.equal(planSync([local({ mtimeMs: FUTURE, shortId: "n1" })], [online()])[0].action, "update");
  assert.equal(planSync([local({ mtimeMs: PAST, shortId: "n1" })], [online()])[0].action, "current");
});

test("an online copy newer than the file is a conflict, never an update", () => {
  const [a] = planSync([local({ shortId: "n1" })], [online({ updated_at: new Date(FUTURE).toISOString() })]);
  assert.equal(a.action, "conflict");
});

test("a note matched by its short id keeps working after a rename", () => {
  const [a] = planSync([local({ slug: "new-name", shortId: "n1", mtimeMs: FUTURE })], [online({ slug: "old-name" })]);
  assert.equal(a.action, "update");
});

test("an online-only note is planned as a download; a synced note already online is compared by date", () => {
  const plan = planSync([local({ fm: { publish: true, visibility: "public" }, shortId: "n1" })], [online(), online({ nano_id: "n2", slug: "gone" })]);
  assert.deepEqual(plan.map((a) => a.action), ["current", "download"]);
  assert.equal(plan[1].path, "gone.md");
});

test("a note online with no publish: line is compared by date, not reported as off", () => {
  const plan = planSync([local({ fm: { publish: true, visibility: "public" }, shortId: "n1", mtimeMs: Date.parse("2026-12-01T10:00:00Z") })], [online({ updated_at: "2026-12-01T10:00:00Z" })]);
  assert.equal(plan[0].action, "current");
});

test("a note with publish: false is never synced, and an online copy is left alone", () => {
  const plan = planSync([local({ fm: { publish: false }, shortId: "n1" })], [online()]);
  assert.deepEqual(plan, []);
});

test("a future date is sent private until its day; a live note keeps its visibility", () => {
  assert.equal(publishState({ publish: true, visibility: "public" }, "2026-12-09").visibility, "public");
  assert.equal(publishState({ publish: "2027-01-01", visibility: "public" }, "2026-12-09").visibility, "private");
  assert.equal(publishState({ publish: "2026-01-01", visibility: "unlisted" }, "2026-12-09").visibility, "unlisted");
  assert.equal(publishState({ publish: true, visibility: "nonsense" }).synced, false);
});


test("the home note with an empty online slug matches the local ~root note", () => {
  const plan = planSync([local({ fm: { publish: true, visibility: "public" }, shortId: "n1", slug: "~root" })], [online({ slug: "" })]);
  assert.deepEqual(plan.map((a) => a.action), ["current"]);
});

test("the home note is downloaded as index.md, and nested slugs are flattened", () => {
  assert.equal(fileNameForSlug("~root"), "index.md");
  assert.equal(fileNameForSlug("n/nepal"), "n-nepal.md");
});

test("runAutoSync previews without sending, and --apply creates and updates", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "garden-autosync-"));
  fs.writeFileSync(path.join(dir, "fresh.md"), "---\ntitle: Fresh\npublish: true\nvisibility: public\n---\n\nNew.\n");
  const sent = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const method = init.method || "GET";
    sent.push(method);
    if (method === "GET") return new Response(JSON.stringify({ notes: [] }), { status: 200 });
    return new Response(JSON.stringify({ url: "https://x/y", nano_id: "n9" }), { status: 200 });
  };
  const env = { ...process.env };
  process.env.STANDARD_GARDEN_API_KEY = "test-key";
  process.env.STANDARD_GARDEN_API_URL = "https://example.test/api";
  const log = console.log;
  console.log = () => {};
  try {
    await runAutoSync([dir]);
    assert.deepEqual(sent, ["GET"]);
    await runAutoSync([dir, "--apply"]);
    assert.ok(sent.includes("PUT"));
  } finally {
    globalThis.fetch = real;
    process.env = env;
    console.log = log;
  }
});
