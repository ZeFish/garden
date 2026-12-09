import test from "node:test";
import assert from "node:assert/strict";
import { comparableText, findAttachments, hostedHash, mapFrontmatterFiles } from "../src/core/index.js";
import { sha256 } from "../src/engine/hash.js";
import { PNG } from "./engine-helpers.js";

// How a note names its files. Hosting and downloading them are tested with the
// engine (engine.test.js); this is the pure reading of references.

const SHA = await sha256(PNG);

test("finds wiki and markdown attachments, not note embeds or web links", () => {
  const refs = findAttachments("![[a b.png|Cap]] ![[Other note]] ![x](pics/c.jpg \"t\") ![w](https://e.com/z.png) [[l]]");
  assert.deepEqual(refs.map((r) => r.target), ["a b.png", "pics/c.jpg", "https://e.com/z.png"]);
});

test("a plain link to a file is found; a link to a note, or to a .md file, is not", () => {
  const refs = findAttachments("[[doc.pdf]] [[a/b.zip|the plan]] [[A note]] [[note.md]] ![[pic.png]]");
  assert.deepEqual(refs.map((r) => [r.kind, r.target]), [["wikilink", "doc.pdf"], ["wikilink", "a/b.zip"], ["wiki", "pic.png"]]);
  assert.equal(refs[1].alt, "the plan");
});

test("a hosted file is keyed by its hash, so local and hosted copies of one file compare equal", () => {
  const local = comparableText("![[p.png]]", { localKey: () => SHA });
  const hosted = comparableText(`![p](https://x.gd/cdn/u/attachments/${SHA}.png)`);
  assert.equal(local, hosted);
  assert.notEqual(local, comparableText("![[p.png]]", { localKey: () => "0".repeat(64) }));
  assert.equal(hostedHash(`/cdn/u/attachments/${SHA}.png`), SHA);
});

test("a hosted non-image comes back as a plain link and still compares equal to its local embed", () => {
  const link = `[doc](https://x.gd/cdn/u/attachments/${SHA}.pdf)`;
  assert.deepEqual(findAttachments(link).map((r) => r.kind), ["link"]);
  assert.equal(comparableText(link), comparableText("![[doc.pdf]]", { localKey: () => SHA }));
  assert.deepEqual(findAttachments("[site](https://example.com/a.pdf)"), []);
});

test("front matter values that name a file: any key, real file types only, never an address elsewhere", () => {
  // `permalink: 404.html` has an extension too, and is not a file.
  const same = "---\npermalink: 404.html\ntitle: a.png.txt\n---\nx";
  assert.equal(mapFrontmatterFiles(same, () => "BAD"), same);
  const seen = [];
  mapFrontmatterFiles('---\ngarden-favicon: ./logo/f.png\ngarden-brand: "[[b.svg]]"\ncover: https://e.com/c.jpg\n---\n', (f) => {
    seen.push([f.key, f.target]);
    return null;
  });
  assert.deepEqual(seen, [["garden-favicon", "./logo/f.png"], ["garden-brand", "b.svg"]]);
});
