---
title: "@stnd/modules/manual"
aliases: []
created: 2026-11-28 01:00
modified: 2026-12-09 01:40
maturity: sprout
mode: read
publish: true
status: active
tags:
  - module
  - stnd
  - docs
theme: maker
type: note
visibility: public
---

# @[stnd](../../README)/modules/manual

> *Turn Markdown shelves and self-documenting code into a navigable manual.*

`@stnd/modules/manual` is the shared documentation fabrication toolkit for Standard applications. It bundles the chapter/shelf engine, the `publish`/`visibility` contract, Markdown rendering and heading extraction, static search indexing, source-code doc extractors for SCSS and Astro/Svelte components, and drop-in Astro documentation components.

Routes stay inside the consuming app because Vite requires `import.meta.glob` literals to live in the app itself, and each app chooses its own URL mount (`/manual`, `/guide`, `/docs`).

## Quick Start — Editorial Manual

Define your shelf in `modules/manual/manual.js`:

```javascript
import { createManual, pagesFromGlob } from "@stnd/modules/manual/engine";

const files = import.meta.glob("../../content/manual/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const CHAPTERS = [
  { slug: "start", title: "Start" },
  { slug: "reference", title: "Reference" },
];

export const manual = createManual({ chapters: CHAPTERS });

export function getPages() {
  return pagesFromGlob(files, { prefix: "manual", requirePublish: false });
}
```

Render every page in `modules/manual/routes/[...slug].astro` using `renderManualPage` and `<ManualLayout>`:

```astro
---
import ManualLayout from "@stnd/modules/manual/ManualLayout.astro";
import { renderManualPage } from "@stnd/modules/manual/render";
import { manual, getPages } from "../manual.js";

export const prerender = true;

export function getStaticPaths() {
  return manual.staticPaths(getPages());
}

const { raw, slug, redirectTo } = Astro.props;
if (redirectTo) return Astro.redirect(`/manual/${redirectTo}`, 301);

const pages = getPages();
const { html, title, description, headings } = await renderManualPage(raw, { stripH1: true });
---

<ManualLayout {manual} {pages} {slug} {title} {description} {headings}>
  <Fragment set:html={html} />
</ManualLayout>
```

## Subpath Exports

| Import | Purpose |
| :--- | :--- |
| `@stnd/modules/manual` | Module manifest (`id: "stnd-manual"`) |
| `@stnd/modules/manual/engine` | `createManual`, `pagesFromGlob`, `publishState`, `stampPublish` |
| `@stnd/modules/manual/render` | `renderManualPage`, `extractHeadings`, `stripLeadingH1`, `decodeHtmlEntities` |
| `@stnd/modules/manual/search` | `toPlainText`, `buildSearchIndex`, `createSearchIndexResponse` |
| `@stnd/modules/manual/static-html` | Zero-server offline HTML builder (`renderStandaloneHtml`, `buildStaticSiteFiles`, `compileThemeMarkdownToCss`) |
| `@stnd/modules/manual/doc-comments` | JSDoc/CSS `/** ... */` parser and Markdown renderer (`docBlocksToMarkdown`) |
| `@stnd/modules/manual/scss-docs` | SCSS mixin/scale/class extractors (`scssDocsToMarkdown`, `scssGeneratorsToMarkdown`, `scssLiteralClassesToMarkdown`) |
| `@stnd/modules/manual/ui-docs` | Astro `interface Props` & Svelte `@typedef` extractor (`componentDocsToMarkdown`) |
| `@stnd/modules/manual/ManualLayout.astro` | Full 2-column manual page layout (sidebar + TOC + prose + pager) |
| `@stnd/modules/manual/ManualSidebar.astro` | Native `<details>` chapter/page navigation tree |
| `@stnd/modules/manual/ManualToc.astro` | In-page heading table of contents |
| `@stnd/modules/manual/ManualPager.astro` | Previous / next sequential navigation footer |

## Source-Code Documentation Extractors

When a project needs living technical reference generated straight from source files instead of hand-maintained Markdown:

- **`doc-comments.js`** parses a closed JSDoc vocabulary (`@component`, `@name`, `@typedef`, `@category`, `@description`, `@property`, `@example`, `@since`, `@see`), renders clean property tables, and adds live HTML preview stages for explicit `@example html` blocks.
- **`scss-docs.js`** reads `@mixin generate-scale($prefix, $property)` calls and top-level utility rules directly out of SCSS partials.
- **`ui-docs.js`** merges JSDoc blocks with TypeScript `interface Props` fields (including nested object types and index signatures) from `.astro` and `.svelte` files.

## Search Index Endpoint

Expose a static JSON index for launcher/palette search in one line:

```javascript
import { createSearchIndexResponse } from "@stnd/modules/manual/search";
import { getPages } from "../manual.js";

export const prerender = true;
export const GET = () => createSearchIndexResponse(getPages(), { basePath: "/manual" });
```

## For AI Agents

`createManual()` also returns `agentProviders(pages, { basePath, label })`, the manual as providers of the [agent contract](../agents/README.md): one per chapter in shelf order, each listed page a link in `/llms.txt` and readable as Markdown over `/api/mcp`. Declare it from your manual module:

```javascript
// modules/manual/index.module.js
hooks: { "stnd:agents:register": [{ action: "./agents.js", server: true }] }

// modules/manual/agents.js
import { getPages, manual } from "./manual.js";
export default () => manual.agentProviders(getPages(), { basePath: "/manual" });
```

Used by `apps/stnd.build` and `apps/reveal.photos`.

## Publication Contract

`publishState(frontmatter, { requirePublish })` follows Standard::Vault:

- With `requirePublish: true` (default): pages compile only when `publish: true`.
- With `requirePublish: false`: all pages in a dedicated manual directory compile unless `publish: false`.
- `visibility`: `"public"` (routed + listed), `"unlisted"` (routed, hidden from shelf/search), `"private"` (neither routed nor listed).
