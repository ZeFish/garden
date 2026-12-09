"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
  slugify,
  slugPath,
  LocalNoteIndex,
  frontmatterSlug,
  resolveNoteSlug,
  isTwoWay,
} = require("./sync-utils");

describe("sync-utils: slugify & slugPath", () => {
  it("transliterates French accents and ligatures before filtering", () => {
    assert.equal(slugify("Épistémologie sociale"), "epistemologie-sociale");
    assert.equal(slugify("L'œuvre & æther"), "l-oeuvre-aether");
    assert.equal(slugify("---Hello   World!---"), "hello-world");
  });

  it("encodes each segment of a hierarchical slug path without encoding slashes", () => {
    assert.equal(slugPath("5-reference/My Note"), "5-reference/My%20Note");
    assert.equal(slugPath("simple-slug"), "simple-slug");
  });
});

describe("sync-utils: LocalNoteIndex", () => {
  it("matches remote notes across nano_id, pendingMoves, permalink, title, and basename tiers", () => {
    const fNano = { path: "a/One.md", basename: "One" };
    const fMove = { path: "b/Moved.md", basename: "Moved" };
    const fSlug = { path: "c/Custom.md", basename: "Custom" };
    const fBase = { path: "d/Café Crème.md", basename: "Café Crème" };

    const fmByPath = new Map([
      ["a/One.md", { "garden-short": "https://stnd.gd/xyz123" }],
      ["b/Moved.md", {}],
      ["c/Custom.md", { permalink: "/notes/custom-path/" }],
      ["d/Café Crème.md", { title: "Café Crème" }],
    ]);

    const idx = new LocalNoteIndex(
      null,
      [fNano, fMove, fSlug, fBase],
      { "b/Moved.md": "old-location" },
      (_app, file) => fmByPath.get(file.path) || {}
    );

    assert.equal(idx.findMatchForRemote({ nano_id: "xyz123", slug: "anything" }), fNano);
    assert.equal(idx.findMatchForRemote({ slug: "old-location" }), fMove);
    assert.equal(idx.findMatchForRemote({ slug: "notes/custom-path" }), fSlug);
    assert.equal(idx.findMatchForRemote({ slug: "cafe-creme" }), fBase);
    assert.equal(idx.findMatchForRemote({ slug: "nope", title: "Café Crème" }), fBase);
    assert.equal(idx.findMatchForRemote({ slug: "missing" }), null);
  });
});

describe("sync-utils: one slug rule (frontmatterSlug / resolveNoteSlug)", () => {
  it("permalink wins over slug, slashes dropped", () => {
    assert.equal(frontmatterSlug({ permalink: "/a/b/", slug: "x" }), "a/b");
    assert.equal(frontmatterSlug({ slug: "/x/" }), "x");
  });

  it("a blank permalink is no permalink, never the root note", () => {
    assert.equal(frontmatterSlug({ permalink: "" }), undefined);
    assert.equal(frontmatterSlug({ permalink: "   " }), undefined);
    assert.equal(frontmatterSlug({ permalink: "", slug: "s" }), "s");
    assert.equal(resolveNoteSlug({ permalink: "" }, "My Note"), "my-note");
  });

  it("only slashes mean the root note", () => {
    assert.equal(frontmatterSlug({ permalink: "/" }), "");
    assert.equal(resolveNoteSlug({ permalink: "/" }, "index"), "");
    assert.equal(resolveNoteSlug({ permalink: "/" }, "index", { wire: true }), "~root");
  });

  it("falls back to the slugified file name", () => {
    assert.equal(resolveNoteSlug({}, "Épistémologie sociale"), "epistemologie-sociale");
    assert.equal(resolveNoteSlug(undefined, "Plain"), "plain");
  });

  it("does not read a numeric permalink as nothing", () => {
    assert.equal(frontmatterSlug({ permalink: 2024 }), "2024");
  });
});

describe("isTwoWay", () => {
  it("is off by default and for anything that is not exactly '2way'", () => {
    assert.equal(isTwoWay({ syncDirection: "2way" }), true);
    for (const v of ["1way", "", undefined, null, "twoway", "2WAY", 2]) {
      assert.equal(isTwoWay({ syncDirection: v }), false, String(v));
    }
    assert.equal(isTwoWay({}), false);
    assert.equal(isTwoWay(undefined), false);
  });
});
