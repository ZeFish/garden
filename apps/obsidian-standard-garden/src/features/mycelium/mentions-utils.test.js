"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { escapeRegex, getSearchableContent } = require("./mentions-utils");

describe("mentions-utils: escapeRegex", () => {
  it("escapes all special regex metacharacters cleanly", () => {
    const raw = "C++ (v1.0) [test]? *foo/bar^$+|{}";
    const re = new RegExp(escapeRegex(raw));
    assert.equal(re.test(raw), true);
    assert.equal(re.test("Cxx (v100)"), false);
  });
});

describe("mentions-utils: getSearchableContent", () => {
  it("masks frontmatter body with spaces while preserving exact length and offsets", () => {
    const content = [
      "---",
      "title: Mycelium Notes",
      "tags: [garden, thoughts]",
      "---",
      "The Mycelium network connects ideas.",
    ].join("\n");

    const masked = getSearchableContent(content);
    assert.equal(masked.length, content.length);
    assert.equal(masked.indexOf("Mycelium"), content.indexOf("Mycelium network"));
    assert.equal(masked.includes("thoughts"), false);
    assert.ok(masked.startsWith("---\n"));
  });

  it("handles CRLF line endings without shifting body offsets", () => {
    const content = "---\r\ntitle: Concept\r\n---\r\nBody mentions Concept here.";
    const masked = getSearchableContent(content);
    assert.equal(masked.length, content.length);
    const bodyIdx = content.indexOf("Body mentions Concept");
    assert.equal(masked.indexOf("Concept"), bodyIdx + "Body mentions ".length);
  });

  it("returns original text when there is no frontmatter and empty string for falsy input", () => {
    assert.equal(getSearchableContent("Plain body text."), "Plain body text.");
    assert.equal(getSearchableContent(""), "");
    assert.equal(getSearchableContent(null), "");
  });
});
