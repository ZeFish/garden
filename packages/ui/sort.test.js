import test from "node:test";
import assert from "node:assert/strict";
import { compare, nextDirection, sortRows } from "./sort.js";

const names = (rows) => rows.map((r) => r.name);

test("direction cycles ascending, descending, then back to the original order", () => {
  assert.equal(nextDirection("none"), "ascending");
  assert.equal(nextDirection("ascending"), "descending");
  assert.equal(nextDirection("descending"), "none");
  assert.equal(nextDirection(undefined), "ascending");
});

test("numbers sort numerically and numeric text sorts naturally", () => {
  assert.ok(compare(10, 9) > 0);
  assert.ok(compare("10", "9") > 0);
  const rows = [{ name: "a", n: 10 }, { name: "b", n: 9 }, { name: "c", n: 100 }];
  assert.deepEqual(names(sortRows(rows, { key: "n", direction: "ascending" })), ["b", "a", "c"]);
  assert.deepEqual(names(sortRows(rows, { key: "n", direction: "descending" })), ["c", "a", "b"]);
});

test("missing values stay last in both directions", () => {
  const rows = [{ name: "a", n: null }, { name: "b", n: 2 }, { name: "c", n: undefined }, { name: "d", n: 1 }, { name: "e", n: "" }];
  assert.deepEqual(names(sortRows(rows, { key: "n", direction: "ascending" })), ["d", "b", "a", "c", "e"]);
  assert.deepEqual(names(sortRows(rows, { key: "n", direction: "descending" })), ["b", "d", "a", "c", "e"]);
});

test("text uses the locale collation, ignoring accents and case", () => {
  const rows = [{ name: "Zèbre" }, { name: "école" }, { name: "Alma" }];
  assert.deepEqual(names(sortRows(rows, { key: "name", direction: "ascending", locale: "fr" })), ["Alma", "école", "Zèbre"]);
});

test("dates and booleans compare by value", () => {
  assert.ok(compare(new Date("2026-01-02"), new Date("2026-01-01")) > 0);
  assert.ok(compare(true, false) > 0);
});

test("sorting is stable, uses an accessor, and never mutates the input", () => {
  const rows = [{ name: "a", g: 1 }, { name: "b", g: 0 }, { name: "c", g: 1 }, { name: "d", g: 0 }];
  const copy = rows.slice();
  assert.deepEqual(names(sortRows(rows, { key: "g", direction: "ascending" })), ["b", "d", "a", "c"]);
  assert.deepEqual(names(sortRows(rows, { key: "g", direction: "descending" })), ["a", "c", "b", "d"]);
  assert.deepEqual(names(sortRows(rows, { key: "x", direction: "ascending", accessor: (r) => r.g })), ["b", "d", "a", "c"]);
  assert.deepEqual(rows, copy);
});

test("no key or direction none returns a copy in the original order", () => {
  const rows = [{ name: "b" }, { name: "a" }];
  const out = sortRows(rows, { key: "name", direction: "none" });
  assert.deepEqual(out, rows);
  assert.notEqual(out, rows);
  assert.deepEqual(sortRows(rows), rows);
});
