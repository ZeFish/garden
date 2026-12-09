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

import { comparableText, hasLocalImages, parseNoteDate, planSync, withPolicy } from "../src/core/index.js";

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

const note = (o) => ({ rel: "a.md", fm: { publish: true, visibility: "public" }, mtimeMs: 1000, slug: "a", shortId: null, title: "A", text: "t", blocked: null, ...o });
const onl = (o) => ({ nano_id: "n1", slug: "a", title: "A", updated_at: new Date(1000).toISOString(), text: "t", ...o });

test("same text is current even when the server is minutes newer (no false conflict)", () => {
  const plan = planSync([note({ mtimeMs: 1000 })], [onl({ updated_at: new Date(1000 + 20 * 60000).toISOString() })]);
  assert.deepEqual(plan.map((a) => a.action), ["current"]);
});

test("a modified date is not part of the text; a note date parses in the notes' own format", () => {
  assert.equal(comparableText("---\nmodified: 2026-01-01 09:00\n---\nHi"), comparableText("---\nmodified: 2026-02-02 10:00\n---\nHi"));
  assert.equal(parseNoteDate("2026-01-01 09:00"), new Date(2026, 0, 1, 9, 0).getTime());
  assert.equal(parseNoteDate("2026-01-01"), new Date(2026, 0, 1).getTime());
  assert.equal(parseNoteDate("2026-01-01T09:00:00.000Z"), Date.parse("2026-01-01T09:00:00.000Z"));
  assert.equal(parseNoteDate("nonsense"), null);
  assert.equal(parseNoteDate(undefined), null);
});

test("same words, only unhosted embeds online: the local file is an update that hosts them", () => {
  const n = note({ text: "a ![](h1)", looseText: "a ![]", shortId: "n1", mtimeMs: 5000 });
  const o = onl({ text: "a ![]()", looseText: "a ![]" });
  const [a] = planSync([n], [o]);
  assert.equal(a.action, "update");
  assert.match(a.reason, /hosts the images/);
});

test("front matter the garden owns is written as given; what already matches is left; unpublished notes are untouched", async () => {
  const { serverFields } = await import("../src/core/index.js");
  const mk = (extra) => note({ shortId: "n1", fm: { publish: true, visibility: "public", ...extra } });
  const o = [onl({ frontmatter: { "garden-url": "https://standard.garden/@f/a", "garden-new": "x" } })];
  assert.deepEqual(serverFields([mk({ "garden-url": "https://old.example/a" })], o), [
    { path: "a.md", fields: { "garden-url": "https://standard.garden/@f/a", "garden-new": "x" } },
  ]);
  assert.deepEqual(serverFields([mk({ "garden-url": "https://standard.garden/@f/a", "garden-new": "x" })], o), []);
  assert.deepEqual(serverFields([note({ shortId: "n1", fm: { publish: false } })], o), []);
});

test("two files that claim one online note are both a conflict, never sent", () => {
  const a = note({ rel: "a.md", shortId: "n1", text: "x", mtimeMs: 9000 });
  const b = note({ rel: "copy.md", shortId: "n1", text: "y", mtimeMs: 9000 });
  const plan = planSync([a, b], [onl({ text: "z" })]);
  assert.deepEqual(plan.map((x) => x.action), ["conflict", "conflict"]);
  assert.match(plan[0].reason, /shares its online note with copy\.md/);
  assert.equal(withPolicy(plan, "local").filter((x) => x.action === "update").length, 0);
});

import { expandEmbeds } from "../src/core/index.js";

const reader = (notes) => async (name) => (notes[name] ? { id: name, text: notes[name], mtimeMs: 5 } : null);

test("embedded notes: a whole note, a section and a block are put in; front matter is not", async () => {
  const notes = {
    B: "---\ntitle: B\n---\nBee body.\n",
    S: "# Top\nintro\n## One\nfirst\n### Deeper\nd\n## Two\nsecond\n",
    K: "a para\n\nthe key para ^k1\n\nlast\n",
  };
  const r = await expandEmbeds("x ![[B]] y\n![[S#One]]\n![[K#^k1]]\n", reader(notes));
  assert.equal(r.content, "x Bee body. y\n## One\nfirst\n### Deeper\nd\nthe key para\n");
  assert.deepEqual(r.deps.map((d) => d.name).sort(), ["B", "K", "S"]);
});

test("embedded notes: a loop, a missing note, a missing section and a file are left as written", async () => {
  const notes = { A: "A has ![[B]]", B: "B has ![[A]]" };
  assert.equal((await expandEmbeds("![[A]]", reader(notes), { self: "Z" })).content, "A has B has ![[A]]");
  assert.equal((await expandEmbeds("![[A]]", reader(notes), { self: "A" })).content, "![[A]]");
  assert.equal((await expandEmbeds("![[Nope]] ![[A#Nope]] ![[pic.png]] ![[doc.pdf]]", reader(notes))).content, "![[Nope]] ![[A#Nope]] ![[pic.png]] ![[doc.pdf]]");
});

test("embedded notes: nesting stops at three levels", async () => {
  const notes = { A: "a ![[B]]", B: "b ![[C]]", C: "c ![[D]]", D: "d" };
  assert.equal((await expandEmbeds("![[A]]", reader(notes))).content, "a b c ![[D]]");
});
