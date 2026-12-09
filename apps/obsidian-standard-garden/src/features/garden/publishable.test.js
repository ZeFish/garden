const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { isPublishable, isPublishIntent } = require("../../constants.js");

describe("isPublishable: a note is sent only with publish and visibility written in it", () => {
  it("is publishable with publish true or a date, and a visibility", () => {
    assert.equal(isPublishable({ publish: true, visibility: "public" }), true);
    assert.equal(isPublishable({ publish: "2026-01-01", visibility: "unlisted" }), true);
    assert.equal(isPublishable({ publish: "2030-01-01", visibility: "private" }), true);
  });

  it("is not publishable without a visibility, and is still not a draft", () => {
    const fm = { publish: true };
    assert.equal(isPublishable(fm), false);
    // The draft check is unchanged: a note missing visibility is not pruned as a draft.
    assert.equal(isPublishIntent(fm), true);
  });

  it("is not publishable with publish false, an unknown visibility, or nothing", () => {
    assert.equal(isPublishable({ publish: false, visibility: "public" }), false);
    assert.equal(isPublishable({ publish: true, visibility: "nonsense" }), false);
    assert.equal(isPublishable({}), false);
  });
});
