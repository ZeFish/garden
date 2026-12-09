import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { runPush } from "../src/publish.js";
import { loadHashes, saveHashes } from "../src/hashes.js";

function tmpVault() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "garden-push-"));
}

function note(dir, name = "hello.md") {
  const p = path.join(dir, name);
  fs.writeFileSync(p, `---\ntitle: Hello\npermalink: hello\n---\n\nBody.\n`);
  return p;
}

// Replace fetch for the duration of one test; records each request body.
function withFetch(responses, fn) {
  const sent = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    sent.push(JSON.parse(init.body));
    const next = responses.shift();
    return new Response(JSON.stringify(next.body), { status: next.status });
  };
  const env = { ...process.env };
  process.env.STANDARD_GARDEN_API_KEY = "test-key";
  process.env.STANDARD_GARDEN_API_URL = "https://example.test/api";
  const log = console.log;
  console.log = () => {};
  return fn(sent).finally(() => {
    globalThis.fetch = real;
    process.env = env;
    console.log = log;
  });
}

test("first push sends no base and remembers the hash the server returns", async () => {
  const dir = tmpVault();
  const file = note(dir);
  await withFetch([{ status: 200, body: { url: "https://x/y", nano_id: "n1", hash: "h1" } }], async (sent) => {
    await runPush([file, "--vault", dir]);
    assert.equal(sent[0].base_hash, undefined);
    assert.equal(loadHashes(dir).hello, "h1");
  });
});

test("the next push sends the remembered hash as its base", async () => {
  const dir = tmpVault();
  const file = note(dir);
  saveHashes(dir, { hello: "h1" });
  await withFetch([{ status: 200, body: { url: "https://x/y", nano_id: "n1", hash: "h2" } }], async (sent) => {
    await runPush([file, "--vault", dir]);
    assert.equal(sent[0].base_hash, "h1");
    assert.equal(loadHashes(dir).hello, "h2");
  });
});

test("a stale push is refused, nothing is overwritten, the old hash is kept", async () => {
  const dir = tmpVault();
  const file = note(dir);
  saveHashes(dir, { hello: "h1" });
  await withFetch([{ status: 409, body: { code: "stale", error: "changed online" } }], async () => {
    await assert.rejects(runPush([file, "--vault", dir]), /changed online since your last push/);
    assert.equal(loadHashes(dir).hello, "h1");
  });
});

test("--force sends force and skips the base", async () => {
  const dir = tmpVault();
  const file = note(dir);
  saveHashes(dir, { hello: "h1" });
  await withFetch([{ status: 200, body: { url: "https://x/y", nano_id: "n1", hash: "h3" } }], async (sent) => {
    await runPush([file, "--vault", dir, "--force"]);
    assert.equal(sent[0].force, true);
    assert.equal(sent[0].base_hash, undefined);
    assert.equal(loadHashes(dir).hello, "h3");
  });
});

test("a corrupt hash file does not block publishing", () => {
  const dir = tmpVault();
  fs.mkdirSync(path.join(dir, ".garden"));
  fs.writeFileSync(path.join(dir, ".garden", "hashes.json"), "{not json");
  assert.deepEqual(loadHashes(dir), {});
});
