---
title: Guide
aliases: []
created: 2026-06-20 14:04
modified: 2026-06-20 15:18
mode: read
publish: false
tags:
  - book
  - standard
theme: 
type: book
visibility: private
---

# The Guide — how & why

> The **narrative** book. The *how* and the *why*: you read this one. Getting started, the
> philosophy, the protocols. Content in `apps/stnd.gd/modules/guide/content/`.

Six chapters, one folder each under `apps/stnd.gd/modules/guide/content/`. A page's address is its `permalink:` (`/guide/<chapter>/<page>`), its chapter is the first segment, and its position is the `order:` frontmatter key — never the file name.

## Start here — `start/`

`welcome.md` (The Invitation) · `first-note.md` (Planting Your First Note) · `account.md` (Your Account).

## Write & Publish — `publish/`

`web-writer.md` (The Web Writer) · `obsidian.md` (Obsidian: Connect & Publish) · `sync.md` (Synchronize Your Vault) · `status.md` (Note Status & Colors) · `obsidian-reference.md` (Obsidian: Settings & Commands).

## Make it yours — `style/`

`frontmatter.md` (Styling the Soil) · `themes.md` (Themes & Design Tokens) · `layouts.md` (Editorial & Visual Layouts) · `css-hooks.md` (CSS & Rendering Hooks) · `your-garden.md` (Your Garden's Front Page).

## Explore & Connect — `explore/`

`reading.md` (Reading the Garden) · `mycelium.md` (The Mycelium Network & Hyphe) · `compost.md` (The Compost Pipeline) · `annuals-and-perennials.md`.

## Reference — `reference/`

`command-palette.md` · `shortcuts.md` · `deep-linking.md` · `api.md` · `cli.md` · `lexicon.md`.

## Why Standard Garden — `why/`

The philosophy: `manifesto.md` · `three-respects.md` · `respect-for-author.md` · `respect-for-reader.md` · `respect-for-world.md` · `temperaments.md` · `security-and-scale.md`.

One rule keeps the book honest: **each topic has one owner page**; every other page links to it instead of repeating it.

## Base View — Pages du Guide

```base
filters:
  and:
    - note.type == "note"
    - file.folder.includes("apps/stnd.gd/modules/guide/content")
views:
  - type: table
    name: Pages du Guide
    order:
      - note.title
      - file.folder
      - note.modified
    sort:
      - property: note.title
        direction: ASC
    columnSize:
      note.title: 250
      file.folder: 300
      note.modified: 150
```

→ [The bookshelf](https://stnd.build/manual) (the norm books + framework reference) · [The Garden](./apps/stnd.gd/README.md) · [The project board](./README.md#the-project-board)
