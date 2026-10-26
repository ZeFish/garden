---
title: "@stnd/diagnostics"
aliases: []
created: 2026-10-26 14:00
modified: 2026-10-26 14:00
last_audited: 2026-10-26
audit_interval_days: 90
next_audit: 2027-01-24
audit_priority: 3
maturity: seed
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: maker
type: package
visibility: public
---

# @[stnd](../README)/diagnostics

The framework's known errors and its laws, defined **once**.

## ELI5

Standard has rules ("the shell never imports a feature") and errors ("`ERR_FOUNDATION_IMPORTS_FEATURE`, see this page"). They used to be re-typed in the CLI, in the MCP server and in scripts, so they drifted. This package holds them in one place and everyone else reads from it.

## What's inside

| Part | What it is |
| :--- | :--- |
| **Registry** (`LINT`, `RUNTIME`, `find`, `docUrl`) | Every known error: its `ERR_*` code (for lint errors), the law/rule it enforces, its severity and its page on `stnd.build/manual/diagnostic/<slug>`. |
| **Rules** (`lintSource`, `lintModuleBoundaries`, …) | Pure checks: `(source, path) → issues`. No file system, no Astro — they run anywhere. Each issue carries a code, a message, the doc link and a `repair` (problem, solution, bad, good). |
| **Laws** (`LAWS`, `CONVENTIONS`) | The non-negotiable laws and conventions as data, for the MCP server and any tool that explains them. |
| **`@stnd/diagnostics/node`** | `findFiles` and `lintFile`: the file-tree half, for the CLI and scripts. |

## Who uses it

- `@stnd/cli` — `stnd check` walks the files and prints the issues.
- `@stnd/mcp` — the module audit reuses the boundary rules; the server serves the laws.
- `apps/stnd.build` — a test keeps the registry and the `diagnostic/` pages in step (Law 7: every error is documented).

## Rules today

| Code | Enforces |
| :--- | :--- |
| `ERR_SEMANTIC_TAG_REDUNDANT`, `ERR_HYBRID_ELEMENT_STYLING`, `ERR_EXTERNAL_CDN` | markup purity |
| `ERR_ARBITRARY_RHYTHM_MULTIPLIER` | vertical rhythm |
| `ERR_ASTRO_BUSINESS_LOGIC` | Law 3 — `.astro` holds no logic |
| `ERR_CROSS_MODULE_IMPORT`, `ERR_FOUNDATION_IMPORTS_FEATURE`, `ERR_MULTIPLE_FOUNDATION_MODULES` | Law 4 — vertical slices |
| `ERR_HOOK_SERVER_ON_ACTION` | hooks integrity |

## Adding an error

1. Add it to `LINT` in `src/registry.js` (code, slug, rule, severity, title).
2. Write the rule and build issues with `issue("ERR_…", { file, message, repair })` — the registry supplies the rest.
3. Write the page `apps/stnd.build/modules/manual/content/diagnostic/<slug>.md`. A test fails until it exists.

## Notes / Observations

- It is a leaf package: it depends on nothing, so `@stnd/core`, `@stnd/press`, the CLI and the MCP server can all import it without a cycle (it can not live in `@stnd/core`, which sits above them).

## Todo

- [ ] Move the MCP's own markup/style/markdown auditors onto the shared rules, and the runtime errors thrown by `core`, `loader` and `press` onto the registry. [priority:: 3] [token_scale:: 3] [created:: 2026-10-26] [area:: framework]
