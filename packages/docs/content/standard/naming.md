---
title: Naming
order: 1
description: kebab-case for every documented file and folder — lowercase, hyphens, no spaces.
permalink: vault/naming
tags:
  - manual
type: note
publish: true
garden-url: https://francisfontaine.com/vault/naming
garden-short: https://stnd.gd/LLHXOM
created: 2026-07-07T14:40:32.199Z
modified: 2026-08-10T12:14:05.985Z
---

# Naming

Every documented file and folder is **kebab-case**: lowercase letters, digits,
hyphens. No spaces, no capitals, no underscores.

```text
✓ standard-vault.md      ✓ reference/
✗ Standard-Vault.md      ✗ Story/        ✗ ATLAS.md
```

## Why this is a norm, not a taste

- A name you can *guess* is a name you can `open`, `grep`, and link without
  looking it up.
- Case-sensitive filesystems (Linux, some CI) treat `Story/` and `story/` as
  different folders; the norm removes the entire class of bug.
- URLs derive from filenames; kebab-case names are already valid slugs.

## Exceptions

Machine-required names keep their required casing (`README.md`, `LICENSE`,
`CLAUDE.md`) — these are protocols, not documents.
