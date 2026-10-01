---
title: "@stnd/press"
aliases: []
created: 2026-07-05 07:45
modified: 2026-09-16T18:33:52.868Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: tree
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: kernel
type: package
visibility: public
garden-url: https://standard.garden/@francis/readme
garden-short: https://stnd.gd/Yl18ps
permalink: readme
---

# @[stnd](../README)/press

**Markdown → Beautiful HTML with classical typography.**

The typography engine for Standard Garden inspired by 500 years of printing tradition.

> [!tip]
> Built on `markdown-it` for Cloudflare Workers and edge environments.

---

Markdown in, typeset HTML out — but *“typeset”* is doing real work here: smart quotes, real em dashes, orphan prevention, locale-aware spacing rules (a space before `:`/`;`/`!`/`?` becomes non-breaking, because that’s the actual rule). This is what makes a Standard Garden note look like a printed book instead of a GitHub README.

**Use it:**

```javascript
import { Press } from "@stnd/press";
const press = new Press("# Hello\n\nThis is **beautiful** text.");
await press.parse();
console.log(press.html);
```

## Install

```bash
pnpm add @stnd/press
```

## Quick Start

```js
import { Press } from "@stnd/press";

const press = new Press("# Hello\n\nThis is **beautiful** text.");
await press.parse();

console.log(press.html); // Rendered HTML with proper typography
```

### With Astro Content Collections

When using Astro’s content collections, frontmatter is already parsed. Pass it directly to skip redundant parsing:

```js
const { service } = Astro.props;
const press = new Press(service.body, { frontmatter: service.data });
await press.parse();
```

## What it does

1. **Pre-processing** — `::syntax` patterns, Obsidian comment stripping
2. **Module plugins** — Custom `::patterns` from your `index.module.js` (passed explicitly)
3. **Markdown rendering** — CommonMark via `markdown-it` with callouts, footnotes, heading anchors, and Prism syntax highlighting
4. **Post-processing** — Smart quotes, em dashes, ellipses, fractions, orphan prevention, locale-aware spacing
5. **Sanitization** — DOMPurify (opt-in, off by default)

## Options

````js
const press = new Press(content, {
  locale: "fr", // Typography locale (en, fr, de, es, it)
  sanitize: false, // DOMPurify sanitization (default: false)
  renderHtmlAsRaw: false, // Render ```html blocks as raw HTML
  frontmatter: entry.data, // Pre-parsed frontmatter (skip re-parsing)
  plugins: [], // Module press plugins from index.module.js
  checkSyntax: true, // Warn about unprocessed ::patterns
  html: true, // Allow HTML in markdown
  breaks: true, // Convert \n to <br>
  linkify: true, // Auto-link URLs
});
````

## Images

Image handling is **one pipeline**, driven entirely by `config.press.images` (read from the app’s module config). It is deliberately source-agnostic: Press processes the URLs it’s given and never assumes where one app’s bytes live — that assumption is the app’s to declare. (See the framework’s [No Assumption Bleed](../README.md#-no-assumption-bleed-behavioral-isolation) rule and [ADR-0001](https://stnd.build/manual/adr/0001-image-pipeline).)

Two orthogonal layers, each switched on by the **presence of its data**:

```js
// app/modules/core/index.module.js
config: {
  press: {
    images: {
      // Layer A · Resolution — where do the bytes live?
      //   from + to set  → "local-assets": copy loose files referenced by
      //                     basename into `to`, rewrite their <img> src.
      //   neither set     → "passthrough": src is already final (/cdn/…, remote).
      //   exactly one set → fatal config error (stnd.build/manual/press-images-incomplete).
      from: "vault",
      to: "/assets/vault",

      // Layer B · Delivery — wrap the resolved URL for Cloudflare resizing.
      cfImage: { widths: [640, 960, 1280, 1920], quality: 85, format: "auto" },
    },
  },
}
```

| App shape | `from`/`to` | `cfImage` | Mode |
| :-------- | :---------- | :-------- | :--- |
| File-vault site (loose image files) | both | optional | local-assets + CF resize |
| Edge / database site (`/cdn/…`, remote URLs) | omit | optional | passthrough + CF resize |

Layer A’s `local-assets` strategy is Node-only (it copies files at build time); it is dynamically imported and `SSR`-gated, so it never reaches client or edge bundles. Passthrough apps load none of it.

## API

### `Press` Class

```js
const press = new Press(content, options);
await press.parse();

press.html; // Rendered HTML (headings include id attributes)
press.css; // Injected CSS from plugins
press.head; // Injected <head> content from plugins
press.frontmatter; // Parsed (or pre-provided) frontmatter
press.title; // Extracted title
press.readingTime; // "3 mins"
press.wordCount; // 450
press.preview; // Plain-text excerpt
press.isProcessed; // true after parse()
```

### Lightweight Helpers

Import from `@stnd/press/helpers` to avoid pulling in the rendering engine:

```js
import {
  parseFrontmatter, // Parse YAML frontmatter from markdown
  extractTitleFromContent, // Extract title from headings or first line
  excerpt, // Generate plain-text excerpt (alias) — prefer `press.excerpt`
  getReadingTime, // Estimate reading time
  applyFrontmatterEnrichment, // Add computed metadata to frontmatter
  extractCssVariables, // Convert stnd_* keys to CSS custom properties
  generateOgImageUrl, // Build OG image URL from metadata
  shouldShowIndex, // Check if content needs a table of contents
  press, // small bridge object — use `press.excerpt(...)` as the preferred API
} from "@stnd/press/helpers";
```

### Typography (direct access)

```js
import {
  runPreProcessing,
  runPostProcessing,
  getRulesForLocale,
} from "@stnd/press";

// Or access configuration directly
import {
  typographyRules,
  orphanWords,
  fractionMap,
} from "@stnd/press/typography/config.js";
```

### Heading Anchors

All headings in rendered HTML automatically receive `id` attributes via `markdown-it-anchor`. Fragment links like `#my-heading` work out of the box — no post-processing needed.

```html
<!-- Input -->
## My Heading

<!-- Output -->
<h2 id="my-heading">My Heading</h2>
```

## Typography

Press applies locale-aware typographic rules automatically:

| Rule              | Example     | Result                           |
| :---------------- | :---------- | :------------------------------- |
| Em dash           | `--`        | —                                |
| Ellipsis          | `…`       | …                                |
| Smart quotes      | `"hello"`   | *“hello”*                          |
| Fractions         | `1/2`       | ½                                |
| Arrows            | `->`        | →                                |
| Orphan prevention | `a cat`     | `a` + non-breaking space + `cat` |
| Punctuation binding | `Bonjour !` | Non-breaking space before `!`  |

### Punctuation binding

A space typed before `?`, `!`, `:`, `;`, `%`, or inside `«` `»` becomes a
non-breaking space, so a line never turns just before the mark and leaves a
lone `?` opening the next line. This runs for **every locale** — no language
puts a *breaking* space there, and English simply never writes `word ?`, so
the rule is a no-op on English text.

*Inserting* a missing space (`ça?` → `ça ?`) is a real edit rather than a
repair, so it only runs when the content is declared French. Declare it per
note in the frontmatter:

```yaml
---
lang: fr
---
```

`lang` (or `locale`) in the frontmatter wins over the `locale` option and the
app's `press.locale` config — a garden holds notes in several languages and
only the note knows which one it is written in. Region subtags are fine:
`fr-CA` resolves to `fr`.

### Supported Locales

- **English** (`en`) — Curly quotes `""''`, comma thousands `1,000`
- **French** (`fr`) — Guillemets `*«»*`, thin-space thousands `1 000`
- **German** (`de`) — Low quotes `„"`, dot thousands `1.000`
- **Spanish** (`es`) — Guillemets `*«»*`, dot thousands `1.000`
- **Italian** (`it`) — Guillemets `*«»*`, dot thousands `1.000`

## `::syntax` Patterns

Press includes a built-in pattern system for layout directives in markdown:

```markdown
::hero
This text becomes a hero block.

::callout tip
This is a tip callout with an icon.
::end

::columns 2
Left column content.

---

Right column content.
::end

::note This is an inline note.
```

See `typography/SYNTAX_GUIDE.md` for the full list of built-in patterns.

## Syntax Highlighting

Prism.js with these languages out of the box:

`bash`, `yaml`, `json`, `markdown`, `javascript`, `typescript`, `css`

Need more? Import them before creating a Press instance:

```js
import "prismjs/components/prism-python.js";
import "prismjs/components/prism-ruby.js";
import { Press } from "@stnd/press";
```

## Sanitization

Sanitization is **off by default**. Astro and most frameworks handle this already.

Enable it for user-generated content (e.g., Standard Garden’s paste feature):

```js
const press = new Press(untrustedContent, { sanitize: true });
```

When enabled, DOMPurify strips dangerous tags/attributes while preserving semantic HTML, SVGs, `<video>`, `<details>`, and `style` attributes.

## Relationship to other packages

```yml
Raw file (DOCX, PDF, etc.)
       ↓
  @stnd/ingest    →  "Here's clean Markdown"
       ↓
  @stnd/press     →  "Here's beautiful HTML"
```

`@stnd/ingest` handles messy input. `@stnd/press` handles beautiful output.

## Notes / Observations

- Fenced code blocks are opaque to the `::pattern` pass (and to its
  "unprocessed pattern" warning), so a page can show its own syntax verbatim. A
  fence tagged `example` shows the source *and* the live result — see
  `typography/SYNTAX_GUIDE.md` ("Documenting syntax"). Inline code spans are
  still scanned, but the patterns are line-anchored so prose mentions are safe.

## Todo

- [ ] Nothing tracked yet. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]

## Changelog

### 0.7.0

- **Breaking**: Renamed `folios` option → `plugins` (aligns with module architecture rename)
- **Breaking**: Renamed all internal typography *“folio”* terminology → *“plugin”*
- Renamed `initializeTypographyFolios` → `initializeTypographyPlugins`
- Renamed `registerTypographyFolio` → `registerTypographyPlugin`
- Renamed `getMarkdownItFolios` → `getMarkdownItPlugins`
- Renamed `getAllTypographyFolios` → `getAllTypographyPlugins`
- Renamed `clearTypographyFolios` → `clearTypographyPlugins`
- Renamed `markdownFolio` export → `markdownPlugin` (in tags.js, wikilinks.js)
- Updated all references from `index.folio.js` → `index.module.js`

### 0.6.0

- **Breaking**: Removed `document-converter.js` → moved to `@stnd/ingest`
- **Breaking**: Removed `rehype-markdown/` plugins (use markdown-it pipeline instead)
- **Breaking**: Sanitization now **opt-in** (`sanitize: false` by default)
- Added `frontmatter` option to skip re-parsing
- Added `locale` option (replaces `lang`)
- Lazy-initialize typography plugins (no side effects on import)
- Removed dead dependencies: `cheerio`, `mammoth`, `pdfjs-dist`, `html-to-md`
- Removed `@stnd/utils` dependency
- Added `<video>`, `<section>`, `<aside>`, `<nav>`, `style` to sanitization allowlist
- Cleaner, more focused API
