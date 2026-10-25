import test from "node:test";
import assert from "node:assert/strict";
import { lintContent } from "../src/commands/check.js";

test("lintContent: detects ERR_SEMANTIC_TAG_REDUNDANT on semantic tags", () => {
  const badAstro = `
    <header class="app-header flex items-center">
      <h1>Title</h1>
    </header>
  `;
  const issues = lintContent(badAstro, "Test.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_SEMANTIC_TAG_REDUNDANT");
  assert.equal(issues[0].tag, "header");
  assert.equal(issues[0].class, "app-header");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/semantic-tag-redundant");
  assert.ok(issues[0].repair.solution);
  assert.ok(issues[0].repair.bad.includes("<header"));
  assert.ok(issues[0].repair.good.includes("<header>"));
});

test("lintContent: allows clean semantic tags without tag duplication", () => {
  const goodAstro = `
    <header class="prose">
      <nav aria-label="Main">
        <a href="/">Home</a>
      </nav>
    </header>
    <main>
      <article>Content</article>
    </main>
  `;
  const issues = lintContent(goodAstro, "Clean.astro");
  assert.equal(issues.length, 0);
});

test("lintContent: detects ERR_HYBRID_ELEMENT_STYLING when mixing layout classes and inline layout styles", () => {
  const badSvelte = `
    <div class="flex items-center" style="display: flex; gap: 1rem;">
      <span>Item</span>
    </div>
  `;
  const issues = lintContent(badSvelte, "Hybrid.svelte");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_HYBRID_ELEMENT_STYLING");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/hybrid-element-styling");
  assert.ok(issues[0].repair.options.length >= 2);
});

test("lintContent: allows Mode A (100% utility classes) or Mode B (100% scoped style)", () => {
  const modeA = `<div class="flex items-center gap-base"><span>Item</span></div>`;
  assert.equal(lintContent(modeA, "ModeA.svelte").length, 0);

  const modeB = `<div class="custom-card"><span>Item</span></div>`;
  assert.equal(lintContent(modeB, "ModeB.svelte").length, 0);
});
