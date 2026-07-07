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

## Chapter I: Entering the Garden

`apps/stnd.gd/modules/guide/content/1-getting-started/` — `1.1-invitation.md` (1.1 L'Invitation) · `1.2-planting-the-seed.md` (1.2 Planter sa première note) · `1.3-web-writer.md` (1.3 L'Éditeur Web) · `1.4-obsidian-atelier.md` (1.4 L'Atelier Local : Obsidian) · `1.5-guardian-identity.md` (1.5 L'Identité de Gardien) · `1.6-styling-the-soil.md` (1.6 Nourrir le sol) · `1.7-artisan-shortcuts.md` (1.7 Raccourcis de l'Artisan).

## Chapter II: The Spirit of the Place

`apps/stnd.gd/modules/guide/content/2-philosophy/` — `2.1-three-pillars.md` (2.1 La Charte des Trois Respects) · `2.2-respect-for-the-author.md` (2.2 Le Respect de l'Auteur) · `2.3-respect-for-the-reader.md` (2.3 Le Respect du Lecteur) · `2.4-respect-for-the-world.md` (2.4 Le Respect du Monde) · `2.5-six-temperaments.md` (2.5 Les Six Tempéraments).

## Chapter III: Technical Protocols

`apps/stnd.gd/modules/guide/content/3-protocols/` — `3.1-commands-lexicon.md` (3.1 Le Langage des Commandes) · `3.2-mycelium-network.md` (3.2 Le Mycélium) · `3.3-compost-pipeline.md` (3.3 Le Compost) · `3.4-core-api-reference.md` (3.4 Spécifications de l'API) · `3.5-cli-tools-reference.md` (3.5 Commandes du CLI) · `3.6-deep-linking-protocols.md` (3.6 Les Liens Profonds).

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
