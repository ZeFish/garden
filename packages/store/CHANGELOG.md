# @stnd/store

## 0.7.0

### Minor Changes

- Auto-bumped @stnd/store due to modified code.

### Patch Changes

- Updated dependencies
  - @stnd/log@0.7.0

## 0.6.0

### Minor Changes

- Auto-bumped @stnd/store due to modified code.

### Patch Changes

- Updated dependencies
  - @stnd/log@0.6.0

## 0.5.2

### Patch Changes

- c6305f2: `wrangler` is now a dev dependency. Nothing in these packages imports it, but it was declared as a runtime dependency everywhere, so installing any `@stnd/*` package pulled in wrangler, workerd and miniflare (about 240 MB). The Obsidian plugin's dependency tree drops from 63 packages to 19.
- Updated dependencies [c6305f2]
  - @stnd/log@0.5.2

## 0.5.1

### Patch Changes

- Auto-bumped @stnd/store due to modified code.
- Updated dependencies
  - @stnd/log@0.5.1
