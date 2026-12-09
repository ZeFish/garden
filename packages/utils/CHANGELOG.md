# @stnd/utils

## 0.14.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

### Patch Changes

- Updated dependencies
  - @stnd/log@0.7.0

## 0.13.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.12.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.11.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.10.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.9.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.8.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

### Patch Changes

- Updated dependencies
  - @stnd/log@0.6.0

## 0.7.3

### Patch Changes

- bb60065: New profile key `garden-hyphe-private` (boolean, Pro): lets Hyphe also read the author's private notes, for them alone. It is a structural key, so it survives the profile cache rebuild from the root note.

## 0.7.2

### Patch Changes

- 869f91f: Excerpts and word counts no longer stop at a `---` in the middle of a frontmatter value (for example `cover: 230110---name.jpg`): the frontmatter fences must be on their own lines. Before, the rest of the frontmatter became the note's excerpt.

## 0.7.1

### Patch Changes

- c6305f2: `wrangler` is now a dev dependency. Nothing in these packages imports it, but it was declared as a runtime dependency everywhere, so installing any `@stnd/*` package pulled in wrangler, workerd and miniflare (about 240 MB). The Obsidian plugin's dependency tree drops from 63 packages to 19.
- Updated dependencies [c6305f2]
  - @stnd/log@0.5.2

## 0.7.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.6.1

### Patch Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.6.0

### Minor Changes

- Auto-bumped @stnd/utils due to modified code.

## 0.5.1

### Patch Changes

- Auto-bumped @stnd/utils due to modified code.
- Updated dependencies
  - @stnd/log@0.5.1

## 0.5.0

### Minor Changes

- Folio Load order

### Patch Changes

- Updated dependencies
  - @stnd/log@0.5.0

## 0.4.0

### Minor Changes

- Folio order

### Patch Changes

- Updated dependencies
  - @stnd/log@0.4.0

## 0.3.0

### Minor Changes

- 2d0ae02: NPM Test

### Patch Changes

- Updated dependencies [2d0ae02]
  - @stnd/log@0.3.0

## 0.2.0

### Minor Changes

- 6d8888a: First release

### Patch Changes

- Updated dependencies [6d8888a]
  - @stnd/log@0.2.0
