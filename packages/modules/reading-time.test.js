import { test } from "node:test";
import assert from "node:assert/strict";
import { readingTime } from "./reading-time.js";

const words = (n) => Array.from({ length: n }, () => "word").join(" ");

test("gives nothing for no text, or for something that is not text", () => {
  assert.equal(readingTime(""), null);
  assert.equal(readingTime(undefined), null);
  assert.equal(readingTime(42), null);
});

test("a short text reads less than a minute", () => {
  assert.equal(readingTime(words(10)).label, " - less than 1 minute");
  assert.equal(readingTime(words(224)).minutes, 0);
});

test("counts whole minutes, rounded down", () => {
  assert.equal(readingTime(words(225)).label, " - 1 minute");
  assert.equal(readingTime(words(449)).label, " - 1 minute");
  assert.equal(readingTime(words(450)).label, " - 2 minutes");
  assert.equal(readingTime(words(2250)).minutes, 10);
});

test("counts words as runs of non-whitespace, whatever the whitespace", () => {
  assert.equal(readingTime("  one\ntwo\t three  ").words, 3);
});

test("takes the speed, the prefix and the suffix it is given", () => {
  const r = readingTime(words(300), { wordsPerMinute: 100, prefix: "~", suffix: " to read" });
  assert.deepEqual(r, { minutes: 3, words: 300, label: "~3 minutes to read" });
});
