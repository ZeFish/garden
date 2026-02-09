# Standard Garden — AI Agent Instructions

> **Read [`AGENTS.md`](../AGENTS.md) at the repository root. That is the single source of truth.**

This file exists because some tools (GitHub Copilot, Codespaces) look here automatically.
Everything you need — architecture, rules, patterns, file locations, vocabulary — lives in `AGENTS.md`.

## Non-Negotiable Rules (Summary)

1. **No backward compatibility. No shims. No legacy code.** We are pre-release.
2. **DRY code.** Check for existing helpers before writing new ones.
3. **`.astro` files contain no logic.** Only model usage and template rendering.
4. **Folio vertical slices.** All app code lives in `folio/`. The `spine/` folio is the foundation.
5. **Import hierarchy is strict.** Features → spine → `@stnd/*`. Never cross-import between feature folios.
6. **Files marked `// @agents lock true` cannot be modified** without explicit user permission.
7. **Always verify with `pnpm build`** in the relevant app after changes.

## Key Files

| File | What it is |
|:-----|:-----------|
| `AGENTS.md` | **Start here.** Full architecture, rules, patterns, file map. |
| `ATLAS.md` | The poetic framework — how the system *feels*. |
| `README.md` | Public-facing project overview. |
| `.dependency-cruiser.cjs` | Enforces folio boundary rules. |
| `apps/stnd.gd/folio/spine/` | 🦴 Foundation folio — domain models, layouts, client boot. |
| `packages/astro/standard.js` | The orchestrator integration. |

## Quick Import Reference

```javascript
// Domain models (from the spine)
import { Note } from '@folio/spine/models/Note';
import Author from '@folio/spine/models/Author';
import { visitorStore } from '@folio/spine/models/Visitor';

// Spine layouts and utilities
import Base from '@folio/spine/layouts/Base.astro';
import { getCurrentSlug } from '@folio/spine/client/urls';

// Framework packages
import Log from '@stnd/log';
import { slugify } from '@stnd/utils';
```

For everything else, read `AGENTS.md`.