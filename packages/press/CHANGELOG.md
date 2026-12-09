# @stnd/press

## 0.16.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies
  - @stnd/dom@0.3.0
  - @stnd/log@0.7.0
  - @stnd/utils@0.14.0

## 0.15.1

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.13.0

## 0.15.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.14.1

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.12.0

## 0.14.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.13.3

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.11.0

## 0.13.2

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.10.0

## 0.13.1

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.9.0

## 0.13.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

### Patch Changes

- Updated dependencies
- Updated dependencies
- Updated dependencies
  - @stnd/dom@0.2.0
  - @stnd/log@0.6.0
  - @stnd/utils@0.8.0

## 0.12.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.11.5

### Patch Changes

- Updated dependencies [bb60065]
  - @stnd/utils@0.7.3

## 0.11.4

### Patch Changes

- 869f91f: Excerpts and word counts no longer stop at a `---` in the middle of a frontmatter value (for example `cover: 230110---name.jpg`): the frontmatter fences must be on their own lines. Before, the rest of the frontmatter became the note's excerpt.
- Updated dependencies [869f91f]
  - @stnd/utils@0.7.2

## 0.11.3

### Patch Changes

- c6305f2: `wrangler` is now a dev dependency. Nothing in these packages imports it, but it was declared as a runtime dependency everywhere, so installing any `@stnd/*` package pulled in wrangler, workerd and miniflare (about 240 MB). The Obsidian plugin's dependency tree drops from 63 packages to 19.
- Updated dependencies [c6305f2]
  - @stnd/dom@0.1.2
  - @stnd/log@0.5.2
  - @stnd/utils@0.7.1

## 0.11.2

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.7.0

## 0.11.1

### Patch Changes

- Auto-bumped @stnd/press due to modified code.

## 0.11.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.10.1

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.6.1

## 0.10.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.9.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.8.1

### Patch Changes

- Updated dependencies
  - @stnd/utils@0.6.0

## 0.8.0

### Minor Changes

- Auto-bumped @stnd/press due to modified code.

## 0.7.2

### Patch Changes

- Auto-bumped @stnd/press due to modified code.

## 0.7.1

### Patch Changes

- Auto-bumped @stnd/press due to modified code.
- Updated dependencies
- Updated dependencies
- Updated dependencies
  - @stnd/dom@0.1.1
  - @stnd/log@0.5.1
  - @stnd/utils@0.5.1

## 0.6.0

### Minor Changes

- **Breaking**: Removed `document-converter.js` — moved to new `@stnd/ingest` package
- **Breaking**: Removed `rehype-markdown/` folios (markdown-it is the single rendering path, works in Cloudflare Workers)
- **Breaking**: Sanitization now **opt-in** (`sanitize: false` by default)
- **Breaking**: Removed `@stnd/utils` dependency
- Added `frontmatter` option to accept pre-parsed frontmatter (skip re-parsing from content)
- Added `locale` option (replaces `lang`)
- Lazy-initialize typography folios (no module-level side effects on import)
- Removed dead dependencies: `cheerio`, `mammoth`, `pdfjs-dist`, `html-to-md`
- Added `<video>`, `<source>`, `<section>`, `<aside>`, `<nav>`, `style` attr to sanitization allowlist
- Cleaner parser cache key (no more `JSON.stringify` of entire config)

### Patch Changes

- Removed unused benchmark and test-createPreview scripts

## 0.5.0

### Minor Changes

- Folio Load order

### Patch Changes

- Updated dependencies
  - @stnd/log@0.5.0
  - @stnd/utils@0.5.0

## 0.4.0

### Minor Changes

- Folio order

### Patch Changes

- Updated dependencies
  - @stnd/log@0.4.0
  - @stnd/utils@0.4.0

## 0.3.0

### Minor Changes

- 2d0ae02: NPM Test

### Patch Changes

- Updated dependencies [2d0ae02]
  - @stnd/log@0.3.0
  - @stnd/utils@0.3.0

## 0.2.0

### Minor Changes

- 6d8888a: First release

### Patch Changes

- Updated dependencies [6d8888a]
  - @stnd/log@0.2.0
  - @stnd/utils@0.2.0
