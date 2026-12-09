import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { missingDates, noteDate } from "../src/core/index.js";

const coreDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "core");

test("the core imports nothing from Node, so any tool can embed it", () => {
  const offenders = fs
    .readdirSync(coreDir)
    .filter((f) => f.endsWith(".js"))
    .filter((f) => /from\s+["']node:|require\(["']node:|process\./.test(fs.readFileSync(path.join(coreDir, f), "utf8")));
  assert.deepEqual(offenders, []);
});

test("missing dates are added from the file; written ones are kept", () => {
  const created = new Date(2026, 0, 1, 9, 0).getTime();
  const modified = new Date(2026, 0, 2, 10, 30).getTime();
  assert.deepEqual(missingDates({}, { createdMs: created, modifiedMs: modified }), {
    created: "2026-01-01 09:00",
    modified: "2026-01-02 10:30",
  });
  assert.deepEqual(missingDates({ created: "2020-05-05", modified: "2021-06-06" }, { createdMs: created, modifiedMs: modified }), {});
  assert.deepEqual(missingDates({ created: "2020-05-05" }, { createdMs: created, modifiedMs: modified }), { modified: "2026-01-02 10:30" });
  assert.equal(noteDate(created), "2026-01-01 09:00");
});

import { comparableText, hasLocalImages, planSync } from "../src/core/index.js";

test("text compares equal across the differences two tools introduce", () => {
  const local = "---\ntitle: A\ngarden-url: https://francisfontaine.com/a\n---\n\nHello ![[pic one.jpg]]  \r\n";
  const online = "---\ntitle: A\ngarden-url: https://standard.garden/@x/a\ngarden-short: https://stnd.gd/n1\n---\n\nHello ![pic one](https://standard.garden/cdn/u/attachments/abc.jpg)\n";
  assert.equal(comparableText(local), comparableText(online));
  assert.notEqual(comparableText(local), comparableText(online.replace("Hello", "Bye")));
});

test("local images are detected; hosted ones are not", () => {
  assert.equal(hasLocalImages("![[a.png]]"), true);
  assert.equal(hasLocalImages("![alt](pics/a.png)"), true);
  assert.equal(hasLocalImages("![alt](https://standard.garden/cdn/x.png)"), false);
  assert.equal(hasLocalImages("no images"), false);
});

const note = (o) => ({ rel: "a.md", fm: { publish: true, visibility: "public" }, mtimeMs: 1000, slug: "a", shortId: null, title: "A", text: "t", hasImages: false, ...o });
const onl = (o) => ({ nano_id: "n1", slug: "a", title: "A", updated_at: new Date(1000).toISOString(), text: "t", ...o });

test("same text is current even when the server is minutes newer (no false conflict)", () => {
  const plan = planSync([note({ mtimeMs: 1000 })], [onl({ updated_at: new Date(1000 + 20 * 60000).toISOString() })]);
  assert.deepEqual(plan.map((a) => a.action), ["current"]);
});

test("different text still follows the dates: a newer server is a conflict", () => {
  const plan = planSync([note({ text: "mine" })], [onl({ text: "theirs", updated_at: new Date(1000 + 60000).toISOString() })]);
  assert.deepEqual(plan.map((a) => a.action), ["conflict"]);
});

test("an upload of a note with local images is blocked, never sent", () => {
  const upd = planSync([note({ text: "mine", hasImages: true, mtimeMs: 9e12 })], [onl({ text: "theirs" })]);
  assert.equal(upd[0].action, "blocked");
  const create = planSync([note({ hasImages: true })], []);
  assert.equal(create[0].action, "blocked");
  assert.match(create[0].reason, /local images/);
});

import { publishState as ps } from "../src/core/index.js";
const cases = JSON.parse(fs.readFileSync(path.join(coreDir, "conformance.json"), "utf8"));

test("conformance: the shared cases hold for the CLI", () => {
  for (const c of cases.publishState) {
    const s = ps(c.fm, c.today);
    assert.equal(s.synced, c.synced, c.name);
    assert.equal(s.visibility, c.visibility, c.name);
  }
  for (const c of cases.sameText) assert.equal(comparableText(c.a) === comparableText(c.b), c.equal, c.name);
  for (const c of cases.localImages) assert.equal(hasLocalImages(c.text), c.has, c.text);
  for (const c of cases.noteDate) assert.equal(noteDate(new Date(c.ms).getTime()), c.text);
});
