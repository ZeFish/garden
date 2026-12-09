# @stnd/ingest

## 0.4.0

### Minor Changes

- Auto-bumped @stnd/ingest due to modified code.

## 0.3.0

### Minor Changes

- Auto-bumped @stnd/ingest due to modified code.

## 0.2.1

### Patch Changes

- c6305f2: `wrangler` is now a dev dependency. Nothing in these packages imports it, but it was declared as a runtime dependency everywhere, so installing any `@stnd/*` package pulled in wrangler, workerd and miniflare (about 240 MB). The Obsidian plugin's dependency tree drops from 63 packages to 19.

## 0.2.0

### Minor Changes

- Auto-bumped @stnd/ingest due to modified code.

## 0.1.1

### Patch Changes

- Auto-bumped @stnd/ingest due to modified code.
