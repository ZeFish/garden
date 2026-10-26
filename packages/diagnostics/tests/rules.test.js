import test from "node:test";
import assert from "node:assert/strict";
import {
  lintSource,
  lintMarkupContent,
  lintRhythmConformance,
  lintAstroLogic,
  lintModuleBoundaries,
  lintModuleManifest,
  lintFoundationModules,
} from "../index.js";

test("lintSource: detects ERR_SEMANTIC_TAG_REDUNDANT on semantic tags", () => {
  const badAstro = `
    <header class="app-header flex items-center">
      <h1>Title</h1>
    </header>
  `;
  const issues = lintSource(badAstro, "Test.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_SEMANTIC_TAG_REDUNDANT");
  assert.equal(issues[0].tag, "header");
  assert.equal(issues[0].class, "app-header");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/semantic-tag-redundant");
  assert.ok(issues[0].repair.solution);
  assert.ok(issues[0].repair.bad.includes("<header"));
  assert.ok(issues[0].repair.good.includes("<header>"));
});

test("lintSource: allows clean semantic tags without tag duplication", () => {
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
  const issues = lintSource(goodAstro, "Clean.astro");
  assert.equal(issues.length, 0);
});

test("lintSource: detects ERR_HYBRID_ELEMENT_STYLING when mixing layout classes and inline layout styles", () => {
  const badSvelte = `
    <div class="flex items-center" style="display: flex; gap: 1rem;">
      <span>Item</span>
    </div>
  `;
  const issues = lintSource(badSvelte, "Hybrid.svelte");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_HYBRID_ELEMENT_STYLING");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/hybrid-element-styling");
  assert.ok(issues[0].repair.options.length >= 2);
});

test("lintSource: allows Mode A (100% utility classes) or Mode B (100% scoped style)", () => {
  const modeA = `<div class="flex items-center gap-base"><span>Item</span></div>`;
  assert.equal(lintSource(modeA, "ModeA.svelte").length, 0);

  const modeB = `<div class="custom-card"><span>Item</span></div>`;
  assert.equal(lintSource(modeB, "ModeB.svelte").length, 0);
});

test("lintMarkupContent: detects ERR_EXTERNAL_CDN dependencies", () => {
  const cdnCode = `<script src="https://cdn.jsdelivr.net/npm/lodash@4.17.21/lodash.min.js"></script>`;
  const issues = lintMarkupContent(cdnCode, "Component.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_EXTERNAL_CDN");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/external-cdn");
});

test("lintAstroLogic: detects ERR_ASTRO_BUSINESS_LOGIC in frontmatter", () => {
  const badAstro = `---
import { db } from "../db.js";
const data = await db.selectFrom("notes").selectAll().execute();
---
<div>Output</div>`;
  const issues = lintAstroLogic(badAstro, "Page.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_ASTRO_BUSINESS_LOGIC");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/astro-business-logic");
  assert.ok(issues[0].repair.solution);
});

test("lintModuleBoundaries: detects ERR_CROSS_MODULE_IMPORT between sibling feature modules", () => {
  const siblingImportCode = `
    import { something } from "@modules/gallery/utils.js";
  `;
  const issues = lintModuleBoundaries(siblingImportCode, "apps/stnd.gd/modules/writer/writer.ts");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_CROSS_MODULE_IMPORT");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/cross-module-import");
});

test("lintModuleBoundaries: allows importing foundation core module @modules/core", () => {
  const coreImportCode = `
    import { Note } from "@modules/core/models/Note.js";
  `;
  const issues = lintModuleBoundaries(coreImportCode, "apps/stnd.gd/modules/writer/writer.ts");
  assert.equal(issues.length, 0);
});

test("lintModuleBoundaries: the foundation core must not import a feature module", () => {
  const code = `
    import ManualSidebar from "@modules/manual/components/ManualSidebar.astro";
  `;
  const issues = lintModuleBoundaries(code, "apps/stnd.build/modules/core/layouts/Base.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_FOUNDATION_IMPORTS_FEATURE");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/foundation-imports-feature");
  assert.match(issues[0].repair.solution, /Hook zone/);
});

test("lintModuleBoundaries: core may import itself and @stnd packages", () => {
  const code = `
    import { Note } from "@modules/core/models/Note.js";
    import Hook from "@stnd/core/Hook";
  `;
  const issues = lintModuleBoundaries(code, "apps/stnd.build/modules/core/layouts/Base.astro");
  assert.equal(issues.length, 0);
});

test("lintModuleManifest: detects ERR_HOOK_SERVER_ON_ACTION", () => {
  const badManifest = `
    export default {
      hooks: {
        "launcher:action": { handler: "./action.js", server: true }
      }
    };
  `;
  const issues = lintModuleManifest(badManifest, "modules/test/index.module.ts");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_HOOK_SERVER_ON_ACTION");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/hook-server-on-action");
});

test("lintFoundationModules: detects ERR_MULTIPLE_FOUNDATION_MODULES when an app declares multiple foundation spines", () => {
  const manifests = [
    { relativePath: "apps/stnd.gd/modules/core/index.module.js", content: `export default { id: "core", role: "foundation" };` },
    { relativePath: "apps/stnd.gd/modules/spine/index.module.js", content: `export default { id: "spine", role: "foundation" };` }
  ];
  const issues = lintFoundationModules(manifests);
  assert.equal(issues.length, 2);
  assert.equal(issues[0].code, "ERR_MULTIPLE_FOUNDATION_MODULES");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/multiple-foundation-modules");
});

test("lintFoundationModules: passes when an app has exactly one foundation spine", () => {
  const manifests = [
    { relativePath: "apps/stnd.gd/modules/core/index.module.js", content: `export default { id: "core", role: "foundation" };` },
    { relativePath: "apps/stnd.gd/modules/writer/index.module.js", content: `export default { id: "writer" };` }
  ];
  const issues = lintFoundationModules(manifests);
  assert.equal(issues.length, 0);
});

test("lintRhythmConformance: detects ERR_ARBITRARY_RHYTHM_MULTIPLIER on floating space multipliers", () => {
  const badCss = `
    .panel-head {
      min-height: calc(var(--space) * 1.45);
    }
  `;
  const issues = lintRhythmConformance(badCss, "Panel.astro");
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_ARBITRARY_RHYTHM_MULTIPLIER");
  assert.equal(issues[0].doc, "https://stnd.build/manual/diagnostic/arbitrary-rhythm-multiplier");
  assert.ok(issues[0].repair.solution);
});

test("lintRhythmConformance: allows canonical composed rhythm tokens", () => {
  const goodCss = `
    .panel-head {
      min-height: calc(var(--space) + var(--space-half));
      height: calc(var(--space) - var(--trim));
      width: calc(var(--space) * 2);
    }
  `;
  const issues = lintRhythmConformance(goodCss, "Panel.astro");
  assert.equal(issues.length, 0);
});


test("lintModuleBoundaries: a relative import into a sibling module is a cross-module import", () => {
  const issues = lintModuleBoundaries(
    `import { formatTag } from "../../tags/formatter.js";`,
    "apps/stnd.gd/modules/writer/ui/toolbar.js",
    { relative: true },
  );
  assert.equal(issues.length, 1);
  assert.equal(issues[0].code, "ERR_CROSS_MODULE_IMPORT");
});

test("lintModuleBoundaries: relative imports inside the module, into core, or out of modules/ are fine", () => {
  const file = "apps/stnd.gd/modules/writer/ui/toolbar.js";
  const opts = { relative: true };
  assert.equal(lintModuleBoundaries(`import a from "./helpers.js";`, file, opts).length, 0);
  assert.equal(lintModuleBoundaries(`import a from "../../core/models/Note.js";`, file, opts).length, 0);
  assert.equal(lintModuleBoundaries(`import a from "../../../../workers/fakes.js";`, file, opts).length, 0);
});

test("lintModuleBoundaries: relative imports between folders are not checked by default (plain feature folders, e.g. Reveal's desktop app)", () => {
  const issues = lintModuleBoundaries(`import a from "../library/index.js";`, "apps/reveal/modules/shell/appController.js");
  assert.equal(issues.length, 0);
});
