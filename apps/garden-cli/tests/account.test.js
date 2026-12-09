import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runList, runNew, runPull, runWhoami } from "../src/account.js";

// Account commands need only a key and the API: no Obsidian, no plugin data.

function withServer(routes, fn) {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    const u = new URL(String(url));
    calls.push(u.pathname);
    const body = routes[u.pathname];
    if (!body) return new Response(JSON.stringify({ error: "nope" }), { status: 404 });
    return new Response(JSON.stringify(body), { status: 200 });
  };
  const env = { ...process.env };
  process.env.STANDARD_GARDEN_API_KEY = "test-key";
  process.env.STANDARD_GARDEN_API_URL = "https://example.test/api";
  const log = console.log;
  const lines = [];
  console.log = (...a) => lines.push(a.join(" "));
  return fn(calls, lines).finally(() => {
    globalThis.fetch = real;
    process.env = env;
    console.log = log;
  });
}

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "garden-acc-"));

test("whoami reads the account from the key alone", async () => {
  await withServer({ "/api/me": { username: "francis", tier: "free", notesCount: 3, lastSync: null } }, async (calls, lines) => {
    await runWhoami([]);
    assert.ok(lines.some((l) => l.includes("@francis")));
    assert.ok(lines.some((l) => l.includes("3 online")));
    assert.deepEqual(calls, ["/api/me"]);
  });
});

test("list prints the notes online", async () => {
  const notes = [{ slug: "hello", title: "Hello", nano_id: "abc", updated_at: "2026-12-01T10:00:00.000Z" }];
  await withServer({ "/api/publish": { notes } }, async (_calls, lines) => {
    await runList([]);
    assert.ok(lines.some((l) => l.includes("hello")));
    assert.ok(lines.some((l) => l.includes("1 note(s)")));
  });
});

test("pull writes the online note and gives it the online date", async () => {
  const dir = tmp();
  const content = "---\ntitle: Hello\n---\n\nBody.\n";
  await withServer({ "/api/publish/hello": { content, updated_at: "2026-12-01T10:00:00.000Z" }, "/api/publish": { notes: [{ slug: "hello", nano_id: "abc123", frontmatter: { "garden-short": "https://stnd.gd/abc123" } }] } }, async () => {
    await runPull(["hello", "--out", dir]);
    const file = path.join(dir, "hello.md");
    assert.match(fs.readFileSync(file, "utf8"), /title: Hello[\s\S]*Body\./);
    assert.equal(fs.statSync(file).mtime.toISOString(), "2026-12-01T10:00:00.000Z");
    assert.match(fs.readFileSync(file, "utf8"), /garden-short: https:\/\/stnd\.gd\/abc123/);
  });
});

test("pull refuses to replace a file unless --force", async () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "hello.md"), "mine");
  await withServer({ "/api/publish/hello": { content: "online", updated_at: "2026-12-01T10:00:00.000Z" }, "/api/publish": { notes: [] } }, async () => {
    await assert.rejects(runPull(["hello", "--out", dir]), /already exists/);
    assert.equal(fs.readFileSync(path.join(dir, "hello.md"), "utf8"), "mine");
    await runPull(["hello", "--out", dir, "--force"]);
    assert.match(fs.readFileSync(path.join(dir, "hello.md"), "utf8"), /online/);
  });
});

test("new creates a note with a title and a date, ready to push", async () => {
  const dir = tmp();
  await withServer({}, async () => {
    await runNew(["Mon", "premier", "jardin", "--out", dir]);
    const file = path.join(dir, "mon-premier-jardin.md");
    const text = fs.readFileSync(file, "utf8");
    assert.match(text, /^---\ntitle: Mon premier jardin\ncreated: \d{4}-\d{2}-\d{2}\n---/);
  });
});
