import assert from "node:assert/strict";
import { test } from "node:test";
import { Press } from "@stnd/press";
import { stampPublish } from "./engine.js";
import {
  escapeHtml,
  safeStyleCss,
  compileThemeMarkdownToCss,
  compileFrontmatterOverridesToCss,
  renderStandaloneHtml,
  relPath,
  rewriteInternalLinks,
  buildStaticSiteFiles,
} from "./static-html.js";

test("compileThemeMarkdownToCss and compileFrontmatterOverridesToCss emit valid CSS", () => {
  const themeMd = `---
type: theme
theme: editorial
color-light-accent: "#1f4f82"
font-text: "\\"Literata\\", serif"
---

\`\`\`css
.prose p { hyphens: auto; }
\`\`\`
`;
  const themeCss = compileThemeMarkdownToCss(themeMd);
  assert.match(themeCss, /\[data-theme="editorial"\]/);
  assert.match(themeCss, /--color-light-accent: #1f4f82;/);
  assert.match(themeCss, /\.prose p \{ hyphens: auto; \}/);

  const noteCss = compileFrontmatterOverridesToCss({
    "reading-width": "40rem",
    stnd_line_height: "1.6",
    signal: "#cc0000",
  });
  assert.match(noteCss, /:root \{/);
  assert.match(noteCss, /--reading-width: 40rem;/);
  assert.match(noteCss, /--line-height: 1\.6;/);
  assert.match(noteCss, /--signal: #cc0000;/);
});

test("renderStandaloneHtml supports inline CSS, external cssHrefs, TOC, and XSS escaping", () => {
  assert.equal(escapeHtml('<script>"x"</script>'), "&lt;script&gt;&quot;x&quot;&lt;/script&gt;");
  assert.equal(safeStyleCss("body{}</style><script>"), "body{}<\\/style><script>");

  const inlineDoc = renderStandaloneHtml({
    title: "My <Note>",
    description: "Summary",
    html: "<p>Hello</p>",
    theme: "editorial",
    standardCss: ":root { --space: 1rlh; }",
    themeCss: "[data-theme='editorial'] { --ratio: 1.25; }",
    noteCss: ":root { --reading-width: 38rem; }",
    headings: [
      { depth: 2, text: "One", slug: "one" },
      { depth: 2, text: "Two", slug: "two" },
    ],
  });
  assert.match(inlineDoc, /^<!doctype html>/i);
  assert.match(inlineDoc, /<title>My &lt;Note&gt;<\/title>/);
  assert.match(inlineDoc, /data-theme="editorial"/);
  assert.match(inlineDoc, /data-stnd="styles"/);
  assert.match(inlineDoc, /On this page \(2\)/);

  const linkedDoc = renderStandaloneHtml({
    title: "Linked",
    html: "<p>Hi</p>",
    cssHrefs: ["../assets/standard.css", "../assets/manual.css"],
    showToc: false,
  });
  assert.match(linkedDoc, /<link rel="stylesheet" href="\.\.\/assets\/standard\.css">/);
  assert.doesNotMatch(linkedDoc, /data-stnd="styles"/);
  assert.doesNotMatch(linkedDoc, /On this page/);
});

test("relPath and rewriteInternalLinks build offline-safe relative hrefs", () => {
  assert.equal(relPath("start/intro.html", "assets/standard.css"), "../assets/standard.css");
  assert.equal(relPath("index.html", "start/intro.html"), "start/intro.html");
  assert.equal(relPath("start/intro.html", "start/setup.html"), "setup.html");

  const slugToFile = new Map([
    ["start/setup", "start/setup.html"],
    ["reference/api", "reference/api.html"],
  ]);
  const rewritten = rewriteInternalLinks(
    '<p><a href="/start/setup#install">Setup</a> <a href="./reference/api.md">API</a> <a href="https://example.com">Ext</a></p>',
    "start/intro.html",
    slugToFile,
  );
  assert.match(rewritten, /href="setup\.html#install"/);
  assert.match(rewritten, /href="\.\.\/reference\/api\.html"/);
  assert.match(rewritten, /href="https:\/\/example\.com"/);
});

test("buildStaticSiteFiles builds manual mode (nested) and garden mode (flat)", async () => {
  const manualPages = stampPublish([
    new Press("---\ntitle: Intro\norder: 1\npublish: true\n---\n\n# Intro\n\nSee [Setup](/start/setup).\n\n## A\n\n## B\n", {
      slug: "start/intro",
    }),
    new Press("---\ntitle: Setup\norder: 2\npublish: true\n---\n\n# Setup\n\nStep one.\n", {
      slug: "start/setup",
    }),
    new Press("---\ntitle: Secret\npublish: false\n---\n\nHidden", {
      slug: "start/secret",
    }),
  ]);

  const manualFiles = await buildStaticSiteFiles(manualPages, {
    title: "Test Manual",
    standardCss: "body { margin: 0; }",
    themeCss: "[data-theme='documentation'] {}",
  });

  assert.ok(manualFiles.has("index.html"));
  assert.ok(manualFiles.has("assets/standard.css"));
  assert.ok(manualFiles.has("assets/manual.css"));
  assert.ok(manualFiles.has("start/intro.html"));
  assert.ok(manualFiles.has("start/setup.html"));
  assert.ok(manualFiles.has("search-index.json"));
  assert.equal(manualFiles.has("start/secret.html"), false);

  const introHtml = manualFiles.get("start/intro.html");
  assert.match(introHtml, /href="\.\.\/assets\/standard\.css"/);
  assert.match(introHtml, /href="setup\.html"/);
  assert.match(introHtml, /class="stnd-sidebar"/);
  assert.match(introHtml, /rel="next"/);

  const gardenPages = stampPublish([
    new Press("---\ntitle: First Note\npublish: true\ntheme: forest\n---\n\n# First Note\n\nForest body.\n", {
      slug: "first-note",
    }),
  ]);

  const gardenFiles = await buildStaticSiteFiles(gardenPages, {
    title: "Alice's Garden",
    theme: "garden",
    standardCss: "body { margin: 0; }",
    resolveThemeCss: (id) => (id === "forest" ? '[data-theme="forest"] { --ok: 1; }' : ""),
  });

  const noteHtml = gardenFiles.get("first-note.html");
  assert.match(noteHtml, /data-theme="forest"/);
  assert.match(noteHtml, /--ok: 1;/);
  assert.match(noteHtml, /Back to Alice&#39;s Garden/);
  assert.match(gardenFiles.get("index.html"), /stnd-index-filter/);
});
