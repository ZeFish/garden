const test = require("node:test");
const assert = require("node:assert/strict");
const { applyLeafThemes, syncPopoutWindow } = require("./scope-utils");

function makeEl() {
  const attrs = new Map();
  const classes = new Set();
  return {
    attrs,
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      has: (c) => classes.has(c),
    },
    setAttribute: (k, v) => attrs.set(k, v),
    removeAttribute: (k) => attrs.delete(k),
    getAttribute: (k) => attrs.get(k) ?? null,
  };
}

test("applyLeafThemes sets per-leaf data-stnd-theme and clears when disabled", () => {
  const leafA = { view: { file: { path: "a.md" }, containerEl: makeEl() } };
  const leafB = { view: { file: { path: "b.md" }, containerEl: makeEl() } };
  const workspace = { iterateAllLeaves: (cb) => [leafA, leafB].forEach(cb) };
  const cache = {
    getFileCache: (f) => ({ frontmatter: { theme: f.path === "a.md" ? "forest" : "mono" } }),
  };
  const resolveTheme = (fm) => fm?.theme || "";

  applyLeafThemes(workspace, cache, resolveTheme, true);
  assert.equal(leafA.view.containerEl.getAttribute("data-stnd-theme"), "forest");
  assert.equal(leafB.view.containerEl.getAttribute("data-stnd-theme"), "mono");

  applyLeafThemes(workspace, cache, resolveTheme, false);
  assert.equal(leafA.view.containerEl.getAttribute("data-stnd-theme"), null);
  assert.equal(leafB.view.containerEl.getAttribute("data-stnd-theme"), null);
});

test("syncPopoutWindow mirrors style elements and body attributes", () => {
  const makeDoc = () => {
    const byId = new Map();
    const head = {
      appendChild: (el) => byId.set(el.id, el),
    };
    return {
      head,
      body: makeEl(),
      getElementById: (id) => byId.get(id) ?? null,
      createElement: () => ({ id: "", textContent: "", remove() { byId.delete(this.id); } }),
    };
  };

  const mainDoc = makeDoc();
  mainDoc.body.setAttribute("data-stnd-theme", "editorial");
  const stndTheme = mainDoc.createElement("style");
  stndTheme.id = "stnd-theme";
  stndTheme.textContent = "[data-stnd-theme='editorial']{}";
  mainDoc.head.appendChild(stndTheme);

  const popoutDoc = makeDoc();
  syncPopoutWindow(popoutDoc, mainDoc, true, ["stnd-adapter-focus"]);

  assert.equal(popoutDoc.body.classList.has("stnd-adapter"), true);
  assert.equal(popoutDoc.body.classList.has("stnd-adapter-focus"), true);
  assert.equal(popoutDoc.body.getAttribute("data-stnd-theme"), "editorial");
  assert.equal(popoutDoc.getElementById("stnd-theme").textContent, "[data-stnd-theme='editorial']{}");
});
