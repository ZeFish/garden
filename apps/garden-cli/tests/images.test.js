import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { comparableText, findAttachments, hostedHash, replaceAttachments } from "../src/core/index.js";
import { createResolver, hostAttachments, localizeAttachments, sha256 } from "../src/attachments.js";

const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const SHA = sha256(PNG);

test("finds wiki and markdown attachments, not note embeds or web links", () => {
  const refs = findAttachments("![[a b.png|Cap]] ![[Other note]] ![x](pics/c.jpg \"t\") ![w](https://e.com/z.png) [[l]]");
  assert.deepEqual(refs.map((r) => r.target), ["a b.png", "pics/c.jpg", "https://e.com/z.png"]);
});

test("a hosted file is keyed by its hash, so local and hosted copies of one file compare equal", () => {
  const local = comparableText("![[p.png]]", { localKey: () => SHA });
  const hosted = comparableText(`![p](https://x.gd/cdn/u/attachments/${SHA}.png)`);
  assert.equal(local, hosted);
  assert.notEqual(local, comparableText("![[p.png]]", { localKey: () => "0".repeat(64) }));
  assert.equal(hostedHash(`/cdn/u/attachments/${SHA}.png`), SHA);
});

function fakeGarden() {
  const stored = new Map();
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, "http://x");
    if (u.pathname === "/api/publish/attachment" && req.method === "GET") {
      const h = u.searchParams.get("hash");
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify(stored.has(h) ? { exists: true, url: `/cdn/u/attachments/${h}.png` } : { exists: false }));
    }
    if (u.pathname === "/api/publish/attachment" && req.method === "POST") {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const body = Buffer.concat(chunks);
      const start = body.indexOf(Buffer.from("\r\n\r\n")) + 4;
      const bytes = body.subarray(start, body.indexOf(Buffer.from("\r\n--"), start));
      const h = sha256(bytes);
      stored.set(h, bytes);
      res.setHeader("content-type", "application/json");
      return res.end(JSON.stringify({ url: `/cdn/u/attachments/${h}.png` }));
    }
    const m = u.pathname.match(/attachments\/([0-9a-f]{64})\.png$/);
    if (m && stored.has(m[1])) return res.end(stored.get(m[1]));
    res.statusCode = 404;
    res.end();
  });
  return new Promise((r) => server.listen(0, () => r({ server, stored, apiUrl: `http://127.0.0.1:${server.address().port}/api` })));
}

test("upload replaces local files by hosted addresses in the copy; download brings them back", async () => {
  const { server, stored, apiUrl } = await fakeGarden();
  try {
    const dir = mkdtempSync(join(tmpdir(), "garden-img-"));
    mkdirSync(join(dir, "pics"));
    writeFileSync(join(dir, "pics", "p.png"), PNG);
    const note = join(dir, "n.md");
    const original = "Hi\n![[p.png]]\n![alt](pics/p.png)\n";
    writeFileSync(note, original);

    const up = await hostAttachments(original, { notePath: note, resolver: createResolver(dir), apiUrl, apiKey: "k", slug: "n" });
    assert.equal(up.missing.length, 0);
    assert.equal(stored.size, 1, "the same file is stored once");
    assert.match(up.content, new RegExp(`!\\[p\\]\\(http://127.0.0.1:\\d+/cdn/u/attachments/${SHA}\\.png\\)`));
    assert.equal(readFileSync(note, "utf8"), original, "the file on disk is untouched");

    const down = await localizeAttachments(up.content, { notePath: join(dir, "out", "n.md"), folder: join(dir, "out", "attachments"), apiUrl, apiKey: "k" });
    assert.equal(down.downloaded, 1);
    assert.match(down.content, /!\[p\]\(attachments\/p\.png\)/);
    assert.deepEqual(readFileSync(join(dir, "out", "attachments", "p.png")), PNG);

    const gone = await hostAttachments("![[nope.png]]", { notePath: note, resolver: createResolver(dir), apiUrl, apiKey: "k", slug: "n" });
    assert.deepEqual(gone.missing, ["nope.png"]);
  } finally {
    server.close();
  }
});

test("a hosted non-image comes back as a plain link and still compares equal to its local embed", () => {
  const link = `[doc](https://x.gd/cdn/u/attachments/${SHA}.pdf)`;
  assert.deepEqual(findAttachments(link).map((r) => r.kind), ["link"]);
  assert.equal(comparableText(link), comparableText("![[doc.pdf]]", { localKey: () => SHA }));
  assert.deepEqual(findAttachments("[site](https://example.com/a.pdf)"), []);
});

test("a file named in the front matter is hosted, compares equal to its hosted copy, and comes back down", async () => {
  const { mapFrontmatterFiles } = await import("../src/core/index.js");
  // Only real file types count: a permalink with an extension is left alone.
  assert.equal(mapFrontmatterFiles("---\npermalink: 404.html\ntitle: a.png.txt\n---\nx", () => "BAD"), "---\npermalink: 404.html\ntitle: a.png.txt\n---\nx");
  // Any key, quoted or as a wikilink, but never an address elsewhere on the web.
  const seen = [];
  mapFrontmatterFiles('---\ngarden-favicon: ./logo/f.png\ngarden-brand: "[[b.svg]]"\ncover: https://e.com/c.jpg\n---\n', (f) => { seen.push([f.key, f.target]); return null; });
  assert.deepEqual(seen, [["garden-favicon", "./logo/f.png"], ["garden-brand", "b.svg"]]);

  const { server, stored, apiUrl } = await fakeGarden();
  try {
    const dir = mkdtempSync(join(tmpdir(), "garden-fm-"));
    mkdirSync(join(dir, "logo"));
    writeFileSync(join(dir, "logo", "f.png"), PNG);
    const note = join(dir, "index.md");
    const original = "---\ntitle: Home\ngarden-favicon: ./logo/f.png\n---\nHi\n";
    writeFileSync(note, original);

    const up = await hostAttachments(original, { notePath: note, resolver: createResolver(dir), apiUrl, apiKey: "k", slug: "~root" });
    assert.deepEqual(up.missing, []);
    assert.equal(stored.size, 1);
    assert.match(up.content, new RegExp(`garden-favicon: /cdn/u/attachments/${SHA}\\.png`));
    assert.equal(readFileSync(note, "utf8"), original);
    // Local and hosted forms are the same text once the file is keyed by its content.
    const r = createResolver(dir);
    const key = (await import("../src/attachments.js")).inspectAttachments(original, note, r).key;
    assert.equal(comparableText(original, { localKey: key }), comparableText(up.content));

    const down = await localizeAttachments(up.content, { notePath: join(dir, "out", "index.md"), folder: join(dir, "out", "attachments"), apiUrl, apiKey: "k" });
    assert.match(down.content, /garden-favicon: \.\/attachments\/favicon\.png/);
    assert.deepEqual(readFileSync(join(dir, "out", "attachments", "favicon.png")), PNG);

    const gone = await hostAttachments("---\ngarden-brand: ./nope.svg\n---\n", { notePath: note, resolver: r, apiUrl, apiKey: "k", slug: "x" });
    assert.deepEqual(gone.missing, ["./nope.svg"]);
  } finally {
    server.close();
  }
});
