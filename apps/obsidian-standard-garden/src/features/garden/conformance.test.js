const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const core = require("../../core.js");
const { isPublishable } = require("../../constants.js");

const cases = JSON.parse(
  fs.readFileSync(path.join(__dirname, "../../../../garden-cli/src/core/conformance.json"), "utf8"),
);

describe("conformance with the shared core (the same cases the CLI runs)", () => {
  it("publish rule", () => {
    for (const c of cases.publishState) {
      const s = core.publishState(c.fm, c.today);
      assert.equal(s.synced, c.synced, c.name);
      assert.equal(s.visibility, c.visibility, c.name);
    }
  });

  it("the plugin's own publishable check agrees with the core", () => {
    for (const c of cases.publishState) {
      if (c.today !== "2026-12-09") continue;
      // The plugin's check has no clock; compare only where the date does not matter.
      if (typeof c.fm.publish === "string") continue;
      assert.equal(isPublishable(c.fm), c.synced, c.name);
    }
  });

  it("text comparison and image detection", () => {
    for (const c of cases.sameText) assert.equal(core.comparableText(c.a) === core.comparableText(c.b), c.equal, c.name);
    for (const c of cases.localImages) assert.equal(core.hasLocalImages(c.text), c.has, c.text);
  });
});

describe("the plugin reaches the shared engine and rules", () => {
  it("the engine the sync runs on", () => {
    const engine = require("../../engine.js");
    for (const name of ["createEngine", "createGardenClient"]) assert.equal(typeof engine[name], "function", name);
  });

  it("for dates, comparison and files in the front matter", () => {
    for (const name of ["newerSide", "parseNoteDate", "comparableText", "findAttachments", "isLocalTarget", "mapFrontmatterFiles", "parseFrontmatter"]) {
      assert.equal(typeof core[name], "function", name);
    }
    assert.equal(core.newerSide({ mtimeMs: 1, modifiedMs: 5 * 60000 }, { updated_at: "1970-01-01T00:00:00Z", modifiedMs: 0 }), "local");
    assert.equal(
      core.mapFrontmatterFiles("---\ngarden-favicon: ./f.png\n---\n", () => "/cdn/x.png"),
      "---\ngarden-favicon: /cdn/x.png\n---\n",
    );
  });
});
