import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runPush } from "../src/publish.js";

// The server is the record: the index says what is online and when it was
// last written. Each test stubs that index and the PUT, and sets the file's
// modification date to control the comparison.

function note(dir, mtime, extra = "") {
  const p = path.join(dir, "hello.md");
  fs.writeFileSync(p, `---\ntitle: Hello\npublish: true\nvisibility: public\npermalink: hello\n${extra}---\n\nBody.\n`);
  fs.utimesSync(p, mtime, mtime);
  return p;
}

async function withServer(index, fn, { indexStatus = 200 } = {}) {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const method = init.method || "GET";
    calls.push({ method, url: String(url), body: init.body ? JSON.parse(init.body) : null });
    if (method === "GET") {
      return new Response(JSON.stringify({ notes: index }), { status: indexStatus });
    }
    return new Response(JSON.stringify({ url: "https://x/y", nano_id: "n1", frontmatter: { "garden-url": "https://x/y", "garden-short": "https://stnd.gd/n1" } }), { status: 200 });
  };
  const env = { ...process.env };
  process.env.STANDARD_GARDEN_API_KEY = "test-key";
  process.env.STANDARD_GARDEN_API_URL = "https://example.test/api";
  const log = console.log;
  console.log = () => {};
  try {
    await fn(calls);
  } finally {
    globalThis.fetch = real;
    process.env = env;
    console.log = log;
  }
}

const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), "garden-sync-"));
const PAST = new Date("2026-12-01T10:00:00Z");
const FUTURE = new Date("2026-12-09T10:00:00Z");

test("a note not online yet is published, with its file date as updated_at", async () => {
  const d = dir();
  const file = note(d, PAST);
  await withServer([], async (calls) => {
    await runPush([file]);
    const put = calls.find((c) => c.method === "PUT");
    assert.ok(put);
    assert.equal(put.body.updated_at, PAST.toISOString());
  });
});

test("a note online newer than its file is refused, and nothing is sent", async () => {
  const d = dir();
  const file = note(d, PAST, "garden-short: https://stnd.gd/n1\n");
  const index = [{ nano_id: "n1", slug: "hello", updated_at: FUTURE.toISOString() }];
  await withServer(index, async (calls) => {
    await assert.rejects(runPush([file]), /changed online after this file/);
    assert.equal(calls.filter((c) => c.method === "PUT").length, 0);
  });
});

test("a note online older than its file is published", async () => {
  const d = dir();
  const file = note(d, FUTURE, "garden-short: https://stnd.gd/n1\n");
  const index = [{ nano_id: "n1", slug: "hello", updated_at: PAST.toISOString() }];
  await withServer(index, async (calls) => {
    await runPush([file]);
    assert.equal(calls.filter((c) => c.method === "PUT").length, 1);
  });
});

test("--force overwrites a newer online note on purpose", async () => {
  const d = dir();
  const file = note(d, PAST, "garden-short: https://stnd.gd/n1\n");
  const index = [{ nano_id: "n1", slug: "hello", updated_at: FUTURE.toISOString() }];
  await withServer(index, async (calls) => {
    await runPush([file, "--force"]);
    const put = calls.find((c) => c.method === "PUT");
    assert.equal(put.body.force, true);
  });
});

test("an unreadable index publishes nothing", async () => {
  const d = dir();
  const file = note(d, PAST);
  await withServer([], async (calls) => {
    await assert.rejects(runPush([file]), /Could not read the online index/);
    assert.equal(calls.filter((c) => c.method === "PUT").length, 0);
  }, { indexStatus: 500 });
});

test("after publishing, the file keeps the date the server now holds", async () => {
  const d = dir();
  const file = note(d, PAST);
  await withServer([], async () => {
    await runPush([file]);
    assert.equal(fs.statSync(file).mtime.toISOString(), PAST.toISOString());
  });
});

test("a note without visibility is refused, and nothing is sent", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "garden-novis-"));
  const p = path.join(d, "hello.md");
  fs.writeFileSync(p, "---\ntitle: Hello\npublish: true\n---\n\nBody.\n");
  const puts = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    if ((init.method || "GET") === "PUT") puts.push(url);
    return new Response(JSON.stringify({ notes: [] }), { status: 200 });
  };
  try {
    await runPush([p, "--key", "k"]);
  } finally {
    globalThis.fetch = real;
  }
  assert.deepEqual(puts, []);
});

test("a note with no title and no dates is published under its file name, with its dates added", async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "garden-dates-"));
  const p = path.join(d, "Ma note.md");
  fs.writeFileSync(p, "---\npublish: true\nvisibility: public\n---\n\nBody.\n");
  const when = new Date("2026-03-04T05:06:00Z");
  fs.utimesSync(p, when, when);
  const sent = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    if ((init.method || "GET") === "PUT") {
      sent.push(JSON.parse(init.body));
      return new Response(JSON.stringify({ url: "u", nano_id: "abc", hash: "h" }), { status: 200 });
    }
    return new Response(JSON.stringify({ notes: [] }), { status: 200 });
  };
  try {
    await runPush([p, "--key", "k"]);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(sent.length, 1);
  assert.equal(sent[0].title, "Ma note");
  assert.match(sent[0].content, /^created: /m);
  assert.match(sent[0].content, /^modified: /m);
  const file = fs.readFileSync(p, "utf8");
  assert.match(file, /^created: /m);
  assert.equal(fs.statSync(p).mtime.toISOString(), when.toISOString());
});
