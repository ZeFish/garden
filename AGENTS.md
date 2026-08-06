---
aliases: []
created: 2026-06-12 23:43
modified: 2026-07-06 21:58
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# AGENTS Instructions

> [!important]
> **→ Read [`README.md`](./README.md). It is the single source of truth**
>
> for this monorepo — what’s inside, the conventions (rules, naming, architecture), the dev
> environment, and where to go next (per-folder READMEs, each project’s `README.md`, the
> journal, the vault).

This file exists only because some AI tools look for `AGENTS.md` by name. It holds no rules of its own, so nothing can drift out of sync.

The framework architecture and the full manual are published at **stnd.build** (source in `apps/stnd.build/modules/manual/content/`); each package documents itself in its own `README.md`.

*(This file used to carry ~880 lines of architecture notes. That content was redundant with the README + the manual + the package READMEs, so it was retired on 2026-06-12. It lives on in git history if ever needed: `git show HEAD~1:AGENTS.md`.)*

## Règles pour les Agents IA et Éditeurs
- **Règle des Chemins Relatifs** : Utilisez toujours des chemins de fichiers relatifs (ex: `[lien](../../chemin/vers/fichier.md)`) au lieu d’URLs absolues lors du référencement de fichiers dans la documentation, afin que les agents IA et les éditeurs IDE puissent les résoudre et y naviguer nativement.
