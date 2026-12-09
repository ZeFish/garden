import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createEngine, createMemoryFolder } from "../src/engine/index.js";
import { createFakeGarden, note, PNG, T0, MIN, fmt } from "./engine-helpers.js";

const setup = (files, policy) => {
  const folder = createMemoryFolder(files);
  const garden = createFakeGarden();
  return { folder, garden, engine: createEngine({ folder, garden, policy }) };
};
const kinds = (p) => p.actions.map((a) => `${a.action}:${a.path || a.slug}`).sort();

test("the engine imports nothing from Node, so an editor can embed it", () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/engine");
  for (const f of fs.readdirSync(dir)) {
    assert.doesNotMatch(fs.readFileSync(path.join(dir, f), "utf8"), /from\s+["']node:|require\(["']node:|process\./, f);
  }
});

test("a publishing note is created, takes the garden's keys, and keeps its date; then it is up to date", async () => {
  const { folder, garden, engine } = setup({
    "a.md": { data: note("A", "hello"), mtimeMs: T0 },
    "draft.md": { data: "---\ntitle: D\n---\nx", mtimeMs: T0 },
  });
  let p = await engine.plan();
  assert.deepEqual(kinds(p), ["create:a.md"]);
  const results = await engine.apply(p);
  assert.deepEqual(results.map((r) => r.status), ["done"]);
  const text = await folder.read("a.md");
  assert.match(text, /garden-url: https:\/\/standard\.garden\/@f\/a/);
  assert.match(text, /garden-short: https:\/\/stnd\.gd\/n1/);
  assert.equal((await folder.stat("a.md")).mtimeMs, T0, "writing the keys is not an edit");
  assert.equal(garden.notes.size, 1);
  p = await engine.plan();
  assert.deepEqual(kinds(p), ["current:a.md"]);
});

test("an online-only note is downloaded with its files, and the result is up to date", async () => {
  const { folder, garden, engine } = setup({});
  const src = createEngine({
    folder: createMemoryFolder({ "pic.png": PNG, "n.md": { data: note("N", "![[pic.png]]\n"), mtimeMs: T0 } }),
    garden,
  });
  await src.apply(await src.plan());
  assert.equal(garden.files.size, 1);
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["download:n.md"]);
  await engine.apply(p);
  assert.match(await folder.read("n.md"), /!\[pic\]\(attachments\/pic\.png\)/);
  assert.deepEqual([...(await folder.readBinary("attachments/pic.png"))], [...PNG]);
  assert.deepEqual(kinds(await engine.plan()), ["current:n.md"]);
});

test("a local file and its hosted copy are the same; a missing file blocks the note", async () => {
  const { garden, engine } = setup({
    "pics/p.png": PNG,
    "ok.md": { data: note("Ok", "![[p.png]]"), mtimeMs: T0 },
    "bad.md": { data: note("Bad", "![[nope.png]]"), mtimeMs: T0 },
  });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["blocked:bad.md", "create:ok.md"]);
  await engine.apply(p);
  assert.equal(garden.notes.size, 1);
  assert.deepEqual(kinds(await engine.plan()).filter((k) => k.endsWith("ok.md")), ["current:ok.md"]);
});

test("front matter files (garden-favicon) are hosted and compare equal afterwards", async () => {
  const { garden, engine } = setup({
    "logo/f.png": PNG,
    "index.md": { data: note("Home", "hi", "garden-favicon: ./logo/f.png\n"), mtimeMs: T0 },
  });
  await engine.apply(await engine.plan());
  assert.match(garden.notes.get("index").content, /garden-favicon: \/cdn\/u\/attachments\/[0-9a-f]{64}\.png/);
  assert.deepEqual(kinds(await engine.plan()), ["current:index.md"]);
});

test("merge: the note's own modified date decides; a newer online copy is pulled after a backup", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "v1"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  // Someone edits online ten minutes later.
  const old = garden.notes.get("a");
  garden.notes.set("a", { ...old, content: old.content.replace("v1", "v2").replace(fmt(T0) + "\n---", fmt(T0 + 10 * MIN) + "\n---").replace(/modified: .*/, `modified: ${fmt(T0 + 10 * MIN)}`), hash: "x", updated_at: new Date(T0 + 10 * MIN).toISOString() });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["pull:a.md"]);
  await engine.apply(p);
  assert.match(await folder.read("a.md"), /v2/);
  assert.ok([...folder.store.keys()].some((k) => k.startsWith(".garden/backups/") && k.endsWith("a.md")), "the replaced version is kept");
});

test("merge: a local edit is sent with the online hash, so a concurrent online edit is never erased", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "v1"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  await folder.write("a.md", (await folder.read("a.md")).replace("v1", "mine").replace(/modified: .*/, `modified: ${fmt(T0 + 20 * MIN)}`), { mtimeMs: T0 + 20 * MIN });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["update:a.md"]);
  assert.ok(p.actions[0].baseHash);
  // Between the plan and the apply, the garden's copy changes.
  garden.notes.get("a").hash = "changed-online";
  const [r] = await engine.apply(p);
  assert.equal(r.status, "failed");
  assert.match(r.error, /changed online since your last push/);
  assert.match(garden.notes.get("a").content, /v1/, "the online copy was not overwritten");
});

test("policy local: this folder wins, nothing is brought down", async () => {
  const files = { "a.md": { data: note("A", "mine"), mtimeMs: T0 } };
  const { garden, engine } = setup(files, "local");
  garden.notes.set("a", { slug: "a", title: "A", content: note("A", "theirs", "", T0 + 5 * MIN), hash: "h", updated_at: new Date(T0 + 5 * MIN).toISOString(), nano_id: "n9" });
  garden.notes.set("other", { slug: "other", title: "O", content: note("O"), hash: "h2", updated_at: new Date(T0).toISOString(), nano_id: "n8" });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["update:a.md"], "no pull, no download");
  const [r] = await engine.apply(p);
  assert.equal(r.status, "done");
  assert.match(garden.notes.get("a").content, /mine/);
  // The same situation under merge is a pull and a download.
  const m = setup(files, "merge");
  m.garden.notes = garden.notes;
  const mp = await createEngine({ folder: m.folder, garden: { ...garden, index: garden.index }, policy: "merge" }).plan();
  assert.ok(mp.actions.some((a) => a.action === "download"));
});

test("an address that is out of date is corrected without touching a date", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "x"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  garden.domain; // a custom domain is added later
  const wrong = (await folder.read("a.md")).replace("https://standard.garden/@f/a", "https://old.example/a");
  await folder.write("a.md", wrong, { mtimeMs: T0 });
  const p = await engine.plan();
  assert.equal(p.fixes.length, 1);
  await engine.apply(p);
  assert.match(await folder.read("a.md"), /garden-url: https:\/\/standard\.garden\/@f\/a/);
  assert.equal((await folder.stat("a.md")).mtimeMs, T0);
});

test("a note without publish and visibility is never sent", async () => {
  const { garden, engine } = setup({ "n.md": "---\ntitle: N\npublish: true\n---\nx" });
  assert.deepEqual(kinds(await engine.plan()), []);
  const r = await engine.push("n.md");
  assert.equal(r.status, "skipped");
  assert.equal(garden.notes.size, 0);
});
