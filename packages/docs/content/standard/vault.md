---
title: Vault
order: 0
description: The norms of the substrate — how files are named, described, and journaled so they outlive every tool.
permalink: vault
tags:
  - manual
  - book
type: book
publish: true
garden-url: https://standard.garden/@francis/vault
garden-short: https://stnd.gd/RkrYEc
created: 2026-07-07T14:40:13.149Z
modified: 2026-09-16T18:05:36.889Z
---

# Standard::Vault

> **The norm of the ground.** A vault is a folder of plain files that remains
> perfectly readable if every tool around it disappears. These norms exist so
> that promise holds: name things one way, describe them one way, journal one
> way — and any human or machine can navigate the vault in Finder, Obsidian,
> or a terminal, forever.

This book defines **what must be true** of a Standard vault. How the framework
*implements* these norms (the vault loader, the press) is documented in the
[Framework reference](/manual/reference/loader) — the implementation conforms
to this book, never the other way around.

## Sections

| § | Norm | What it fixes |
| :--- | :--- | :--- |
| [Naming](/manual/vault/naming) | kebab-case, no exceptions | files findable by guessing |
| [Frontmatter](/manual/vault/frontmatter) | one property set, keys = design tokens | metadata that machines and themes can trust |
| [The journal](/manual/vault/journal) | `Logs/yymmdd.md`, time headings | a diary any tool can append to |

## The one law behind every section

**File over app.** Information lives in raw, open files. Applications are
interchangeable readers. Deleting a tool must never alter or lock the data.
Everything else in this book is a consequence of taking that law seriously.
