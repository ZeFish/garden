---
title: Standards Overview
description: One standard, five norms — what must be true of a note, a page, and an image, regardless of how it's built.
permalink: standard/introduction
order: 0
tags:
  - manual
type: note
publish: true
---

# Standards Overview

This section is the Standard's own constitution — the rules that make a
note, a page, or an image *conform*, independent of whatever tool wrote it.
Five books, one per content type:

| Book | Governs |
| :--- | :--- |
| [Standard::Vault](/manual/vault) | How files are named, described, and journaled |
| [Standard::Markdown](/manual/markdown) | The text flavor — what markup exists |
| [Standard::Syntax](/manual/syntax) | How that markup typesets — the `::` machine |
| [Standard::Design](/manual/design) | Proportion, color, and type — the visual system |
| [Standard::Photo](/manual/photo) | How images are archived and processed |

## What must be true, never how it's implemented

Every book here answers *what must be true* — a norm, not a recipe. A note
that follows Standard::Vault's naming rule is conformant whether it was
written in Obsidian, a terminal, or by an AI agent. How the framework
*enforces* a norm — the vault loader, the press, the CSS engine — is
documented in [System](/manual/system) instead. Confusing the two is the
fastest way to end up with a norm that only holds because one particular
tool happens to behave a certain way today.

## Reading order

Vault and Markdown first — every note touches both, every time it's
written. Syntax and Design follow, for when a page needs more than plain
prose. Photo is last: it governs one specific medium, not general writing.
