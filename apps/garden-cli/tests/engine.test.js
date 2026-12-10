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

test("a plain link to a file is hosted and links to it; a link to a note named like a file is left alone", async () => {
  const { garden, folder, engine } = setup({
    "files/doc.pdf": PNG,
    "a.md": { data: note("A", "Read [[doc.pdf|the paper]], see [[Node.js]] and [[photo.png]]."), mtimeMs: T0 },
    "photo.png": PNG,
  });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["create:a.md"]);
  await engine.apply(p);
  const sent = garden.notes.get("a").content;
  assert.match(sent, /Read \[the paper\]\(https:\/\/standard\.garden\/cdn\/[^)]+\/attachments\/[0-9a-f]{64}\.pdf\)/);
  assert.match(sent, /[^!]\[photo\.png\]\(https:[^)]+\.png\)/, "a plain link to an image stays a link, not an embed");
  assert.ok(sent.includes("[[Node.js]]"), "a link to a note is not touched");
  assert.deepEqual(kinds(await engine.plan()), ["current:a.md"]);
  assert.match(await folder.read("a.md"), /\[\[doc\.pdf\|the paper\]\]/, "the file in the folder is not rewritten");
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

test("status and push use the sync's own rule for one note", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "v1"), mtimeMs: T0 } });
  assert.equal((await engine.status("a.md")).action, "create");
  await engine.apply(await engine.plan());
  const s = await engine.status("a.md");
  assert.equal(s.action, "current");
  assert.match(s.online.content, /v1/);
  const old = garden.notes.get("a");
  garden.notes.set("a", { ...old, content: old.content.replace("v1", "v2").replace(/modified: .*/, `modified: ${fmt(T0 + 10 * MIN)}`), hash: "h2", updated_at: new Date(T0 + 10 * MIN).toISOString() });
  assert.equal((await engine.status("a.md")).action, "pull");
  await assert.rejects(engine.push("a.md"), /changed online after this file was last written/);
  assert.match(garden.notes.get("a").content, /v2/, "nothing was overwritten");
  await engine.pull("a.md", "a");
  assert.match(await folder.read("a.md"), /v2/);
  assert.ok([...folder.store.keys()].some((k) => k.startsWith(".garden/backups/")));
  assert.equal((await engine.push("a.md", { force: true })).status, "published");
});

test("a note renamed in the folder keeps its online note: the garden follows its short id", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "x"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  const text = (await folder.read("a.md")).replace(/permalink: a\n/, "permalink: b\n");
  await folder.write("b.md", text, { mtimeMs: T0 });
  folder.store.delete("a.md");
  const s = await engine.status("b.md");
  assert.equal(s.online?.slug, "a", "matched by its short id, not by its new address");
});

test("an address with a slash is sent as a path, not as %2F", async () => {
  const { createGardenClient } = await import("../src/engine/client.js");
  const urls = [];
  const c = createGardenClient({ apiUrl: "https://x.test/api", apiKey: "k", pace: {}, retries: 0, fetchImpl: async (u) => (urls.push(u), { ok: true, status: 200, json: async () => ({}) }) });
  await c.getNote("5-reference/over view");
  await c.putNote("5-reference/over view", { content: "" });
  assert.deepEqual(urls, ["https://x.test/api/publish/5-reference/over%20view", "https://x.test/api/publish/5-reference/over%20view"]);
});

test("a protected note: the word stays local, the garden's copy compares equal, a pull keeps the word", async () => {
  const { folder, garden, engine } = setup({ "p.md": { data: note("P", "secret text", "password: hunter2\n"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  // What the garden stores (it hashes the word and keeps the sentinel).
  const stored = garden.notes.get("p");
  stored.content = stored.content.replace("password: hunter2", "password: __protected__");
  assert.deepEqual(kinds(await engine.plan()), ["current:p.md"]);
  stored.content = stored.content.replace("secret text", "edited online").replace(/modified: .*/, `modified: ${fmt(T0 + 10 * MIN)}`);
  stored.hash = "h2";
  stored.updated_at = new Date(T0 + 10 * MIN).toISOString();
  await engine.apply(await engine.plan());
  const text = await folder.read("p.md");
  assert.match(text, /edited online/);
  assert.match(text, /password: hunter2/);
});

test("a file that cannot be downloaded does not lose the note: it comes down linked online, and the failure is said", async () => {
  const { folder, garden, engine } = setup({});
  const gone = "a".repeat(64);
  const url = `${garden.origin}/cdn/u/attachments/${gone}.png`;
  garden.notes.set("p", { slug: "p", title: "P", content: note("P", `before ![x](${url}) after`), hash: "h", updated_at: new Date(T0).toISOString(), nano_id: "n1" });
  const results = await engine.apply(await engine.plan());
  assert.equal(results[0].status, "done");
  assert.match(results[0].warning, /1 file\(s\) not downloaded/);
  const text = await folder.read("p.md");
  assert.match(text, /before !\[x\]\(https:\/\/standard\.garden\/cdn\/u\/attachments\/a{64}\.png\) after/);
});

test("a note created online without a permalink is up to date after it comes down with one", async () => {
  const { garden, engine } = setup({});
  garden.notes.set("web", { slug: "web", title: "W", content: note("W", "typed on the web"), hash: "h", updated_at: new Date(T0).toISOString(), nano_id: "n7" });
  await engine.apply(await engine.plan());
  assert.deepEqual(kinds(await engine.plan()), ["current:web.md"]);
});

test("embedded notes: sent as their text, up to date after, and an edit of the embedded note is sent again", async () => {
  const { garden, folder, engine } = setup({
    "main.md": { data: note("Main", "Before.\n\n![[Part]]\n\nAfter."), mtimeMs: T0 },
    "notes/Part.md": { data: "---\ntitle: Part\n---\nThe part.\n", mtimeMs: T0 },
  });
  await engine.apply(await engine.plan());
  assert.match(garden.notes.get("main").content, /Before\.\n\nThe part\.\n\nAfter\./);
  assert.ok(!garden.notes.get("main").content.includes("![[Part]]"));
  assert.match(await folder.read("main.md"), /!\[\[Part\]\]/, "the file keeps the embed");
  assert.deepEqual(kinds(await engine.plan()).filter((k) => k.endsWith("main.md")), ["current:main.md"]);

  await folder.write("notes/Part.md", "---\ntitle: Part\n---\nThe part, changed.\n", { mtimeMs: T0 + 30 * MIN });
  const p = await engine.plan();
  assert.deepEqual(kinds(p).filter((k) => k.endsWith("main.md")), ["update:main.md"]);
  await engine.apply(p);
  assert.match(garden.notes.get("main").content, /The part, changed\./);
});

test("embedded notes: a newer online copy of a note that embeds others is a conflict, never a pull", async () => {
  const { garden, folder, engine } = setup({
    "main.md": { data: note("Main", "![[Part]]"), mtimeMs: T0 },
    "Part.md": { data: "just text\n", mtimeMs: T0 },
  });
  await engine.apply(await engine.plan());
  const n = garden.notes.get("main");
  n.content = n.content.replace("just text", "edited on the web").replace(/^modified:.*$/m, `modified: ${fmt(T0 + 60 * MIN)}`);
  n.updated_at = fmt(T0 + 60 * MIN);
  const p = await engine.plan();
  assert.deepEqual(kinds(p).filter((k) => k.endsWith("main.md")), ["conflict:main.md"]);
  assert.match(p.actions.find((a) => a.path === "main.md").reason, /embeds other notes/);
  assert.match(await folder.read("main.md"), /!\[\[Part\]\]/);
});

test("deleted online: a file not edited since is never published back by itself; a newer edit brings it back", async () => {
  const mk = (policy) => setup({ "a.md": { data: note("A", "body"), mtimeMs: T0 } }, policy);
  const deletion = (g) => g.tombstones.push({ slug: "a", nano_id: "gone1", deleted_at: new Date(T0 + 60 * MIN).toISOString() });

  const merge = mk("merge");
  deletion(merge.garden);
  const p = await merge.engine.plan();
  assert.deepEqual(kinds(p), ["conflict:a.md"]);
  assert.match(p.actions[0].reason, /deleted online on .* not edited since/);
  assert.equal((await merge.engine.apply(p)).length ?? 0, 0, "a conflict is not applied");
  assert.equal(merge.garden.notes.size, 0, "nothing was published back");

  const local = mk("local");
  deletion(local.garden);
  assert.deepEqual(kinds(await local.engine.plan()), ["update:a.md"], "policy local: this folder wins");

  const edited = setup({ "a.md": { data: note("A", "body again", "", T0 + 120 * MIN), mtimeMs: T0 + 120 * MIN } });
  deletion(edited.garden);
  assert.deepEqual(kinds(await edited.engine.plan()), ["create:a.md"], "edited after the deletion: it comes back");
});

test("a note that stops saying to publish is taken offline; the file stays and loses the garden's keys", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "hello"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  assert.equal(garden.notes.size, 1);

  // The author turns publishing off: the note has no `publish` any more.
  const text = (await folder.read("a.md")).replace("publish: true\n", "publish: false\n");
  await folder.write("a.md", text, { mtimeMs: T0 });
  let p = await engine.plan();
  assert.deepEqual(kinds(p), ["unpublish:a.md"]);
  const results = await engine.apply(p);
  assert.deepEqual(results.map((r) => `${r.action}:${r.status}`), ["unpublish:done"]);
  assert.equal(garden.notes.size, 0, "it is offline");
  const after = await folder.read("a.md");
  assert.match(after, /hello/, "the file keeps its text");
  assert.doesNotMatch(after, /garden-url|garden-short/);

  // Nothing more to do, and it is not brought back down.
  p = await engine.plan();
  assert.deepEqual(kinds(p), []);
});

test("publish with no visibility is taken offline too", async () => {
  const { folder, garden, engine } = setup({ "a.md": { data: note("A", "hello"), mtimeMs: T0 } });
  await engine.apply(await engine.plan());
  await folder.write("a.md", (await folder.read("a.md")).replace("visibility: public\n", ""), { mtimeMs: T0 });
  const p = await engine.plan();
  assert.deepEqual(kinds(p), ["unpublish:a.md"]);
  assert.match(p.actions[0].reason, /no visibility/);
  await engine.apply(p);
  assert.equal(garden.notes.size, 0);
});

test("a note's files come down where the editor keeps its files, named with its date stamp", async () => {
  const { folder, garden, engine } = setup({});
  folder.attachmentSettings = async () => ({ dir: "Workbench/attachments", stamp: "YYMMDD_HHmm" });
  const src = createEngine({
    folder: createMemoryFolder({ "pic.png": PNG, "n.md": { data: note("N", "![[pic.png]]\n"), mtimeMs: T0 } }),
    garden,
  });
  await src.apply(await src.plan());
  await engine.apply(await engine.plan());
  const d = new Date(T0);
  const two = (n) => String(n).padStart(2, "0");
  const stamp = `${two(d.getFullYear() % 100)}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}`;
  const name = `${stamp}_pic.png`;
  assert.match(await folder.read("n.md"), new RegExp(`!\\[pic\\]\\(Workbench/attachments/${name}\\)`));
  assert.deepEqual([...(await folder.readBinary(`Workbench/attachments/${name}`))], [...PNG]);
  assert.equal(await folder.exists("attachments/pic.png"), false, "nothing lands in a second folder");
  assert.deepEqual(kinds(await engine.plan()), ["current:n.md"], "the note is up to date, files named the way it points");
});
