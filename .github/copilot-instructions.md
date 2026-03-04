# Utopie — AI Agent Instructions

> **Read [`AGENTS.md`](../AGENTS.md) at the repository root. That is the single source of truth.**

This file exists because some tools (GitHub Copilot, Codespaces) look here automatically.
Everything you need — architecture, rules, patterns, file locations, vocabulary — lives in `AGENTS.md`.

## Non-Negotiable Rules (Summary)

1. **No backward compatibility. No shims. No legacy code.** We are pre-release.
2. **DRY code.** Check for existing helpers before writing new ones.
3. **`.astro` files contain no logic.** Only model usage and template rendering.
4. **Module vertical slices.** All app code lives in `modules/`. The `root/` module is the foundation.
5. **Import hierarchy is strict.** Features → root → `@stnd/*`. Never cross-import between feature modules.
6. **Files marked `// @agents lock true` cannot be modified** without explicit user permission.
7. **Always verify with `pnpm build`** in the relevant app after changes.

## Key Files

| File                         | What it is                                                    |
| :--------------------------- | :------------------------------------------------------------ |
| `AGENTS.md`                  | **Start here.** Full architecture, rules, patterns, file map. |
| `ATLAS.md`                   | The poetic framework — how the system _feels_.                |
| `README.md`                  | Public-facing project overview.                               |
| `.dependency-cruiser.cjs`    | Enforces module boundary rules.                               |
| `apps/stnd.gd/modules/root/` | 🦴 Foundation module — domain models, layouts, client boot.   |
| `packages/astro/standard.js` | The orchestrator integration.                                 |

## Quick Import Reference

```javascript
// Domain models (from the root module)
import { Note } from "@modules/root/models/Note";
import Author from "@modules/root/models/Author";
import { visitorStore } from "@modules/root/models/Visitor";

// Root layouts and utilities
import Base from "@modules/root/layouts/Base.astro";
import { getCurrentSlug } from "@modules/root/client/urls";

// Framework packages
import Log from "@stnd/log";
import { slugify } from "@stnd/utils";
```

For everything else, read `AGENTS.md`.
