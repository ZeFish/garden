import assert from "node:assert/strict";
import { test } from "node:test";
import {
  publishState,
  stampPublish,
  pagesFromGlob,
  createManual,
} from "./engine.js";
import {
  decodeHtmlEntities,
  extractHeadings,
  stripLeadingH1,
  renderManualPage,
} from "./render.js";
import {
  toPlainText,
  buildSearchIndex,
  createSearchIndexResponse,
} from "./search.js";
import { parseDocBlocks, docBlocksToMarkdown } from "./doc-comments.js";
import {
  scssDocsToMarkdown,
  scssGeneratorsToMarkdown,
  extractUtilitySections,
  scssLiteralClassesToMarkdown,
} from "./scss-docs.js";
import { componentDocsToMarkdown } from "./ui-docs.js";

test("publishState enforces requirePublish and visibility modes", () => {
  assert.deepEqual(publishState({}), { routed: false, listed: false });
  assert.deepEqual(publishState({ publish: true }), { routed: true, listed: true });
  assert.deepEqual(publishState({ publish: true, visibility: "unlisted" }), {
    routed: true,
    listed: false,
  });
  assert.deepEqual(publishState({ publish: true, visibility: "private" }), {
    routed: false,
    listed: false,
  });

  // Dedicated manual directories can opt into requirePublish: false
  assert.deepEqual(publishState({}, { requirePublish: false }), {
    routed: true,
    listed: true,
  });
  assert.deepEqual(publishState({ publish: false }, { requirePublish: false }), {
    routed: false,
    listed: false,
  });
  assert.deepEqual(
    publishState({ visibility: "private" }, { requirePublish: false }),
    { routed: false, listed: false },
  );
});

test("pagesFromGlob strips prefix and stamps publish state", () => {
  const glob = {
    "../../content/manual/start/intro.md": "---\ntitle: Intro\norder: 1\n---\n\nHello",
    "../../content/manual/start/draft.md":
      "---\ntitle: Secret\npublish: false\n---\n\nHidden",
  };
  const pages = pagesFromGlob(glob, { prefix: "manual", requirePublish: false });
  assert.equal(pages.length, 2);

  const intro = pages.find((p) => p.slug === "start/intro");
  const secret = pages.find((p) => p.slug === "start/draft");
  assert.ok(intro);
  assert.equal(intro.routed, true);
  assert.equal(intro.listed, true);
  assert.ok(secret);
  assert.equal(secret.routed, false);
  assert.equal(secret.listed, false);
});

test("createManual handles chapters, aggregate segments, ordering, shelf, adjacency, and staticPaths", () => {
  const pages = stampPublish([
    {
      slug: "start/second",
      title: "Second",
      content: "# Second",
      frontmatter: { publish: true, order: 2 },
    },
    {
      slug: "start/first",
      title: "First",
      content: "# First",
      frontmatter: { publish: true, order: 1 },
    },
    {
      slug: "norms/alpha",
      title: "Alpha",
      content: "# Alpha",
      frontmatter: { publish: true },
    },
    {
      slug: "standards/beta",
      title: "Beta",
      content: "# Beta",
      frontmatter: { publish: true },
    },
    {
      slug: "start/unlisted",
      title: "Unlisted",
      content: "# Unlisted",
      frontmatter: { publish: true, visibility: "unlisted", order: 3 },
    },
  ]);

  const manual = createManual({
    chapters: [
      { slug: "start", title: "Start", desc: "Start here" },
      { slug: "rules", title: "Rules", desc: "Norms", aggregate: ["standards", "norms"] },
      { slug: "empty", title: "Empty", desc: "Nothing yet" },
    ],
    pillars: [{ id: "guide", title: "Guide", chapters: ["start", "rules"] }],
    sidebarGroup: (ch, slug) => (ch === "rules" ? slug.split("/")[0] : null),
  });

  assert.equal(manual.chapterOf("start/first")?.slug, "start");
  assert.equal(manual.chapterOf("norms/alpha")?.slug, "rules");
  assert.equal(manual.pillarOf("norms/alpha")?.id, "guide");

  const startPages = manual.pagesByChapter("start", pages);
  assert.deepEqual(
    startPages.map((p) => p.slug),
    ["start/first", "start/second", "start/unlisted"],
  );

  const rulesPages = manual.pagesByChapter("rules", pages);
  assert.deepEqual(
    rulesPages.map((p) => p.slug),
    ["standards/beta", "norms/alpha"],
  );

  assert.equal(manual.firstPageOfChapter("start", pages)?.slug, "start/first");

  const sidebarItems = manual.sidebarItemsForChapter("rules", pages, "norms/alpha");
  assert.deepEqual(sidebarItems, [
    { slug: "standards/beta", title: "Beta", num: "01", active: false, group: "standards" },
    { slug: "norms/alpha", title: "Alpha", num: "02", active: true, group: "norms" },
  ]);

  const shelf = manual.getShelf(pages);
  assert.deepEqual(
    shelf.map((c) => c.slug),
    ["start", "rules"],
  );
  assert.deepEqual(
    manual.readingOrder(pages).map((p) => p.slug),
    ["start/first", "start/second", "standards/beta", "norms/alpha"],
  );

  assert.deepEqual(
    manual.adjacentPages("start/second", pages),
    { prev: pages[1], next: pages[3] },
  );
  assert.deepEqual(
    manual.adjacentPages("start/second", pages, { scope: "chapter" }),
    { prev: pages[1], next: null },
  );

  const paths = manual.staticPaths(pages);
  const startRedirect = paths.find((p) => p.params.slug === "start");
  const emptyCover = paths.find((p) => p.params.slug === "empty");
  assert.equal(startRedirect?.props.redirectTo, "start/first");
  assert.match(emptyCover?.props.raw || "", /^# Empty\n\nNothing yet/);
});

test("render helpers decode entities, ignore live examples, strip H1, and parse pages", async () => {
  assert.equal(decodeHtmlEntities("A &amp; B &lt;tag&gt;"), "A & B <tag>");

  const sampleHtml = `
    <h1 id="top">Top</h1>
    <h2 id="intro">Intro &amp; Overview</h2>
    <div class="stnd-doc-live"><h2 id="demo">Demo Heading</h2></div>
    <h3 id="sub">Sub <code>part</code></h3>
    <h4 id="deep">Ignored</h4>
  `;
  assert.deepEqual(extractHeadings(sampleHtml), [
    { depth: 2, text: "Intro & Overview", slug: "intro" },
    { depth: 3, text: "Sub part", slug: "sub" },
  ]);
  assert.equal(stripLeadingH1("<h1>Title</h1>\n<p>Body</p>"), "<p>Body</p>");

  const rendered = await renderManualPage(
    "---\ntitle: Sample\nsummary: Short summary\n---\n\n# Sample\n\n## First\n\nHello.\n",
    { stripH1: true },
  );
  assert.equal(rendered.title, "Sample");
  assert.equal(rendered.description, "Short summary");
  assert.doesNotMatch(rendered.html, /<h1\b/);
  assert.deepEqual(rendered.headings, [{ depth: 2, text: "First", slug: "first" }]);
});

test("search helpers strip markdown and emit JSON index response", async () => {
  assert.equal(
    toPlainText("# Title\n\nSee [docs](/manual/x) and `code`.\n\n> Quote"),
    "Title See docs and code. Quote",
  );

  const pages = [
    {
      slug: "start/intro",
      title: "Intro",
      body: "## Welcome\n\nHello [world](/w).",
      frontmatter: { summary: "First page" },
      listed: true,
    },
    {
      slug: "start/hidden",
      title: "Hidden",
      body: "Secret",
      frontmatter: {},
      listed: false,
    },
  ];

  const index = buildSearchIndex(pages, { basePath: "/docs", trailingSlash: true });
  assert.deepEqual(index, [
    {
      slug: "start/intro",
      title: "Intro",
      description: "First page",
      url: "/docs/start/intro/",
      text: "Welcome Hello world.",
    },
  ]);

  const res = createSearchIndexResponse(pages);
  assert.equal(res.headers.get("Content-Type"), "application/json");
  const json = await res.json();
  assert.equal(json.length, 1);
  assert.equal(json[0].url, "/manual/start/intro");
});

test("doc-comments, scss-docs, and ui-docs generate clean Markdown", () => {
  const scss = `
  /**
   * @name Spacing
   * @description Rhythm scale.
   * @property {variable} --space Base rhythm unit.
   * @example html - Live box
   * <div class="box">Hi</div>
   */
  :root { --space: 1rlh; }

  @mixin generate-scale($prefix, $property) {
    $scales: (
      "": var(--space),
      "2": var(--space-2),
    );
  }
  @include generate-scale(p, padding);

/* === */
/* LAYOUT HELPERS */
/* === */
  .center {
    margin-inline: auto;
  }
  `;

  const blocks = parseDocBlocks(scss);
  assert.equal(blocks.length, 1);
  const docsMd = docBlocksToMarkdown(scss);
  assert.match(docsMd, /## Spacing/);
  assert.match(docsMd, /\| Name \| Description \| Value \|/);
  assert.match(docsMd, /<div class="stnd-doc-live">/);
  assert.equal(scssDocsToMarkdown(scss), docsMd);
  assert.match(scssGeneratorsToMarkdown(scss), /`\.\s*p`|`\.p`/);
  assert.deepEqual(extractUtilitySections(scss), ["LAYOUT HELPERS"]);
  assert.match(scssLiteralClassesToMarkdown(scss), /`\.center`/);

  const astroSrc = `---
/**
 * @component Card
 * @description Structured card container.
 */
interface Props {
  /** Card title */
  title: string;
  /** Optional nested header config */
  header?: { brand?: string; items?: Array<{ title: string; url: string }> };
  [key: string]: unknown;
}
---`;
  const uiMd = componentDocsToMarkdown(astroSrc);
  assert.match(uiMd, /## Card/);
  assert.match(uiMd, /## Props/);
  assert.match(uiMd, /`title`/);
  assert.match(uiMd, /`header\?`/);
  assert.doesNotMatch(uiMd, /\[key/);
});

test("agentProviders: one provider per chapter in shelf order, pages readable as Markdown", () => {
  const manual = createManual({
    chapters: [
      { slug: "start", title: "Start", desc: "Begin here." },
      { slug: "guide", title: "Guide" },
    ],
  });
  const page = (slug, title, extra = {}) => ({ slug, title, body: `# ${title}`, frontmatter: {}, listed: true, ...extra });
  const pages = [
    page("guide/b", "B", { frontmatter: { order: 2 } }),
    page("guide/a", "A", { frontmatter: { order: 1, summary: "First" } }),
    page("start/hello", "Hello"),
    page("loose", "Loose"),
    page("start/hidden", "Hidden", { listed: false }),
  ];
  const providers = manual.agentProviders(pages, { basePath: "/docs/", label: "Docs" });
  assert.deepEqual(providers.map((p) => p.section), ["Docs: Start", "Docs: Guide", "Docs: Other pages"]);
  assert.equal(providers[0].text, "Begin here.");
  assert.deepEqual(providers[1].resources.map((r) => r.url), ["/docs/guide/a", "/docs/guide/b"]);
  assert.equal(providers[1].resources[0].description, "First");
  assert.equal(providers[1].resources[0].read(), "# A");
  assert.equal(providers[2].resources[0].url, "/docs/loose");
});
