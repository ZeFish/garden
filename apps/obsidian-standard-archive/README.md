---
title: Standard Archive
type: project
status: active
maturity: seed
created: 2026-11-20
modified: 2026-11-20
---

# Standard Archive

Lightweight Obsidian plugin that keeps your active vault clean and aligned with what currently occupies your mind. Notes you actively open or edit stay at the surface; untouched notes drift quietly into `Archive/` according to ordered rules while remaining intact, linked, and searchable.

## Features (Phase 1)

- **Silent activity tracking:** listens to `file-open`, `rename`, and `delete` in plugin data (`data.json`) without modifying Markdown files on read.
- **Ordered rules and immunities:** match notes by folder prefix, tag (including nested subtags), and inactivity duration, with global exclusions, published-note protection (`publish: true`), vault-root protection, and per-note frontmatter overrides (`archive: never` or `archive: <days>`).
- **Safe physical archiving:** stamps `archived_at`, `archived_from`, and `#archived` in frontmatter, creates missing folders, resolves filename collisions safely, and moves notes via `fileManager.renameFile()` to preserve all wikilinks.
- **Dry-run preview:** inspect every eligible note before moving anything, deselect individual notes, or protect them in one click.
- **Voluntary wake-up:** reading an archived note keeps it in place; a quiet banner at the top of archived notes offers a 1-click **Wake up** (or **Clear archived status** if already moved out of `Archive/`).

## Commands

- `Standard Archive: Preview archive sweep`
- `Standard Archive: Run archive sweep now`
- `Standard Archive: Archive current note now`
- `Standard Archive: Wake up current note`
- `Standard Archive: Protect current note from archiving`

## Development

```bash
pnpm --filter obsidian-standard-archive test
pnpm --filter obsidian-standard-archive check
pnpm --filter obsidian-standard-archive build
```
