import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeIcon } from "./normalize.js";
import { tokens } from "./tokens.js";

test("an Iconify id passes through, whatever the library", () => {
  assert.equal(normalizeIcon("ph:house"), "ph:house");
  assert.equal(normalizeIcon("lucide:search", {}, "mdi"), "lucide:search");
});

test("a short token resolves through the table", () => {
  assert.equal(normalizeIcon("search"), tokens.search);
  assert.equal(normalizeIcon("anything", { anything: "ph:star" }), "ph:star");
});

test("an app's own table wins over the framework's, which still answers what it lacks", () => {
  assert.equal(normalizeIcon("search", { search: "mdi:magnify" }), "mdi:magnify");
  assert.equal(normalizeIcon("search", { other: "x:y" }), tokens.search);
});

test("an unknown name falls back to the app's library, then to itself", () => {
  assert.equal(normalizeIcon("no-such-token", {}, "bx"), "bx:no-such-token");
  assert.equal(normalizeIcon("no-such-token", {}), "no-such-token");
});

test("nothing in, nothing out", () => {
  assert.equal(normalizeIcon(""), "");
  assert.equal(normalizeIcon(undefined), "");
});

test("every framework token points at a prefix:name", () => {
  for (const [token, target] of Object.entries(tokens)) {
    assert.match(target, /^[a-z0-9-]+:[a-z0-9-]+$/, `${token} -> ${target}`);
  }
});
