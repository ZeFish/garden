---
aliases: []
created: 2026-07-01 12:42
modified: 2026-10-02 18:00
mode: read
publish: false
tags: []
theme: forest
type: note
visibility: private
---

# The Guide — content map

Six chapters, one folder each. A page's address is its `permalink:` (`/guide/<chapter>/<page>`); its chapter is the first segment; its position is the `order:` frontmatter key. File names carry no meaning.

| Folder | Chapter | Pages |
|---|---|---|
| `start/` | Start here | welcome · first-note · account |
| `publish/` | Write & Publish | web-writer · obsidian · sync · status · obsidian-reference |
| `style/` | Make it yours | frontmatter · themes · layouts · css-hooks · your-garden |
| `explore/` | Explore & Connect | reading · mycelium · compost · annuals-and-perennials |
| `reference/` | Reference | command-palette · shortcuts · deep-linking · api · cli · lexicon |
| `why/` | Why Standard Garden | manifesto · three-respects · respect-for-author · respect-for-reader · respect-for-world · temperaments · security-and-scale |

## Rules

- **One owner per topic.** Explain a thing once, on its page; everywhere else, link to it.
- Add `order:` (multiples of 10) to every page; a test fails without it.
- Link with `/guide/<chapter>/<page>#anchor`. Give anchors you link to an explicit `<a id="…">` — headings' generated ids keep their numbering (`2-the-double-…`). A test fails on any dead link or anchor.
- The Obsidian plugin links into this guide (`apps/obsidian-standard-garden/src/constants.js` → `DOCS_URLS`). Moving `publish/sync`, `publish/status`, `publish/obsidian`, `publish/obsidian-reference`, `style/*` means updating it.
