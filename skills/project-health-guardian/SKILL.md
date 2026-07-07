---
name: project-health-guardian
description: Runs a repo health check and keeps a living signature registry of warnings/errors so recurring known issues are tracked and only new issues stand out. Use when the user asks for project health checks or ongoing issue monitoring.
---

# Project Health Guardian

Run a deterministic health check for this monorepo and maintain a local issue-signature registry that updates itself on each run.

## When to use this skill

- The user asks for a project health check.
- The user asks to monitor build/tooling warnings over time.
- The user wants a repeatable "what changed since last run" quality gate.

## Inputs

- Optional flags:
  - `--no-learn` (read-only run, do not update registry)
  - `--strict` (exit non-zero when new issue signatures are discovered)

## Safety boundaries

- This skill never edits source code.
- It only runs project checks and updates its own registry file under `skills/project-health-guardian/state/`.
- It does not execute destructive git operations.

## Execution workflow

1. Run the health checker from repo root.
2. Parse warning/error signatures from tool output.
3. Scan `apps/stnd.gd/modules/**/routes/**/*.astro` for long inline runtime scripts that should move to module client files.
4. Compare all signatures against the registry of previously seen signatures.
5. Update registry metadata unless `--no-learn` is passed.
5. Return a concise report with:
   - command statuses,
   - known recurring signatures,
   - newly observed signatures.

## Output contract

- Prints:
  - command pass/fail summary,
  - known signature count,
  - architecture findings (module-boundary drift),
  - newly discovered signatures for this run.
- Updates `skills/project-health-guardian/state/issues.json` when learning is enabled.

## Examples

```bash
# Standard run (learn mode on)
node skills/project-health-guardian/scripts/health-check.mjs

# Read-only run
node skills/project-health-guardian/scripts/health-check.mjs --no-learn

# CI-style gate: fail if new signatures appear
node skills/project-health-guardian/scripts/health-check.mjs --strict
```
