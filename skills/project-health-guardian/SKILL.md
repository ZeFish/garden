---
name: project-health-guardian
description: Runs a repo health check and reviews build warnings, test results, and architecture rules (long inline scripts in routes). Use when the user asks for project health checks or ongoing issue monitoring.
---

# Project Health Guardian

Perform monorepo health checks, verifying builds, tests, and standard architecture conventions (e.g. keeping routes clean of inline scripts).

## When to use this skill

- The user asks for a project health check.
- The user asks to run automated checks or tests.
- The user wants to audit the codebase for module-boundary violations.

## Safety boundaries

- Do not modify source code during the check.
- Verify everything runs safely from the repository root.

## Execution workflow

1. **Verify build and monorepo rules:**
   - Propose and run `pnpm check` in the repository root.
   - Look for any compilation warnings, Vite warnings, or tsconfig/eslint errors in the output.

2. **Verify tests:**
   - Propose and run `pnpm test` (or specific workspace tests like `cd apps/stnd.gd && pnpm test`).

3. **Verify module boundaries (Route Inline Scripts):**
   - Scan route files in `apps/stnd.gd/modules/**/routes/**/*.astro` using `grep_search` or `find`.
   - Check if any route `.astro` file contains inline `<script>` tags with 20 or more lines of browser logic (e.g., `addEventListener`, `fetch`, `window.`, `location.`, `setTimeout`, etc.).
   - If found, flag them as architecture findings and advise moving the client-side logic to `modules/<module-name>/client/*.ts` to keep the route files clean and declarative.

4. **Summarize findings:**
   - Present a clean report of:
     - Build/Monorepo check status.
     - Test suite execution status.
     - Any long inline scripts in `.astro` routes that violate code architecture.
