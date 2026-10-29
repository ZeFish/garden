import { test } from "node:test";
import assert from "node:assert/strict";
import { publicBacklinks } from "./backlinks.js";

test("keeps the first entry of each URL", () => {
  const list = [
    { url: "/a", title: "First" },
    { url: "/b" },
    { url: "/a", title: "Second" },
  ];
  assert.deepEqual(publicBacklinks(list).map((b) => b.title ?? b.url), ["First", "/b"]);
});

test("leaves out private notes", () => {
  const list = [{ url: "/a", data: { visibility: "private" } }, { url: "/b", data: { visibility: "public" } }, { url: "/c" }];
  assert.deepEqual(publicBacklinks(list).map((b) => b.url), ["/b", "/c"]);
});

test("a private entry hides a later public duplicate of the same URL, as it always did", () => {
  const list = [{ url: "/a", data: { visibility: "private" } }, { url: "/a" }];
  assert.deepEqual(publicBacklinks(list), []);
});

test("is empty for nothing", () => {
  assert.deepEqual(publicBacklinks(), []);
});
