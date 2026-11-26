---
name: project-health-guardian
description: Runs monorepo health checks (`pnpm check`, `pnpm test`, `pnpm boundaries`, `pnpm check:dead-refs`) and scans `.astro` routes for long inline scripts. Use when the user asks for project health checks, build/test verification, or module-boundary audits.
---

# Project Health Guardian

Perform monorepo health checks, verifying builds, tests, dead references, and Standard architecture conventions (vertical-slice module boundaries and keeping `.astro` routes free of business or long inline browser logic).

## When to use this skill

- The user asks for a project health check.
- The user asks to run automated checks, boundaries, or tests across the monorepo.
- The user wants to audit the codebase for module-boundary violations or dead README links.

## Inputs

- Monorepo root (`README.md` and `package.json`).
- Optional target scope (for example `apps/stnd.gd`, `packages/styles`, or full monorepo).
- Route files under `apps/*/modules/**/routes/**/*.astro`.

## Safety boundaries

- Do not modify source code during a read-only health check.
- Run all checks safely from the repository root (`~/Documents/GitHub/utopie`).
- Never suppress warnings or skip failing tests without reporting them explicitly.
- If fixes are requested afterward, sync affected local `README.md` docs and frontmatter (`modified`) in the same pass.

## Execution workflow

1. **Verify monorepo checks and lints:**
   - Run `pnpm check` from the repository root (executes `turbo run check`, `pnpm test:styles`, `pnpm lint:colors --ratchet`, `pnpm lint:markup --ratchet`, `pnpm check:core-routes`, and `pnpm check:astro-boundaries`).
   - Note any compilation warnings, Vite warnings, or tsconfig/eslint errors in the output.

2. **Verify test suites:**
   - Run `pnpm test` from the repository root (executes `pnpm test:styles`, `pnpm test:workarounds`, and `pnpm -r test`), or target a workspace when scoped (`pnpm --filter stnd-gd test`).

3. **Verify module boundaries and documentation links:**
   - Run `pnpm boundaries` to validate `apps/stnd.gd` dependency-cruiser rules.
   - Run `pnpm check:dead-refs` to catch broken internal links across READMEs.

4. **Verify route hygiene (Inline Scripts):**
   - Scan `apps/*/modules/**/routes/**/*.astro` for inline `<script>` tags with 20 or more lines of browser logic (`addEventListener`, `fetch`, `window.`, `location.`, `setTimeout`, etc.).
   - Flag matches as architecture findings and recommend moving client logic to `modules/<module-name>/client/*.ts`.

5. **Documentation sync reminder:**
   - If follow-up fixes alter documented behavior, commands, or module structure, update the owning `README.md` and `modified` frontmatter in the same pass.

## Output contract

- Report a concise status summary covering:
  - `pnpm check` result and warnings.
  - `pnpm test` result (exact scopes run and pass/fail counts).
  - `pnpm boundaries` and `pnpm check:dead-refs` status.
  - Any `.astro` route files with inline `<script>` blocks ≥ 20 lines.

## Examples

1. **"Run a health check on the monorepo."**
   - Execute `pnpm check`, `pnpm test`, `pnpm boundaries`, and `pnpm check:dead-refs` from root, scan `.astro` routes, and report findings.

2. **"Check if stnd.gd has any boundary or inline-script violations."**
   - Run `pnpm check:core-routes`, `pnpm check:astro-boundaries`, `pnpm boundaries`, and inspect `apps/stnd.gd/modules/**/routes/**/*.astro`.
