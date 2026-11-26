---
name: framework-bleed-audit
description: Audit @stnd/* packages and app modules for assumption bleed — shared code that bakes one app's reality and silently breaks others. Use when the user asks to audit a package, check for bleed, verify the doctrine, review framework health after adding an app, or before promoting a module into packages/.
---

# Framework Bleed Audit

Hunt for **assumption bleed** in shared code: any place where one app's identity, origin, policy, or data shape leaked into `packages/*` (or a shared module) and would silently break a second consumer. Born from the cf-images bug (a global plugin rewrote Standard Garden's `/cdn/` URLs into dead paths for every other app) and the 2026-06-14 whole-framework sweep.

## When to use this skill

- The user asks to audit a package or module for bleed / doctrine compliance.
- A **new app** was added to `apps/` (every new consumer is a fresh chance for old assumptions to surface).
- A module is being **promoted** from an app into `packages/` or `packages/modules/`.
- A bug smells like "works in stnd.gd, breaks elsewhere."
- Periodic framework health review (pair with the root `README.md` section `### Audit cadence & task metadata` — `last_audited`, `audit_interval_days`, `next_audit`, `audit_priority`).

## Inputs

- **Scope**: one package (`packages/<name>`) or module (`apps/<app>/modules/<name>`) per pass. If the user says "sweep everything," work through the package registry in [packages/README.md](../../packages/README.md) in import-hierarchy order (utilities → orchestrator → features), one pass each.
- The scoped code's README + manifest (read first).
- The memory file `framework-bleed-audit.md` (auto-memory) — progress, doctrine history, and parked findings. Read at the start of every pass so already-parked items aren't re-found.

## Safety boundaries

- Findings first, fixes second — never silently "improve" while hunting; a pass that changes behavior without naming its finding defeats the audit.
- **No backward-compat shims** when fixing (repo law #1): remove the assumption, don't alias it.
- Auth (`packages/account/auth.js`) findings need live login/email verification — desk task, don't fix headless.
- Anything touching note visibility/ownership paths in stnd.gd is production-sensitive; flag before changing.
- Big structural fixes (ownership moves, auth rework): park as a task in the owning README, don't improvise mid-pass.

## The doctrine (what "clean" means)

From [packages/README.md](../../packages/README.md) — shared code must be **source-agnostic**, app intent must be **declared instead of guessed**, and the framework must **fail loud** when an assumption would silently leak:

1. **Data → config.** App-specific values (origins, titles, emails, paths, price IDs) live in the app's config, never as literals or fallbacks in shared code.
2. **Behavior → modules.** App-specific behavior lives in that app's `modules/` slice, wired through hooks — never as conditionals in shared code.
3. **One owner per concern.** A concern (CORS, slugs, wikilink parsing…) has exactly one shared implementation; duplicates drift.
4. **Presence-of-data = mode.** Features activate because the data/config is present, not because shared code recognizes which app it's running in.
5. **Fail loud.** A violated contract throws at build time with a `https://stnd.build/manual/5-reference/<slug>` link — never a silent no-op. Every new fatal error gets its own reference page (see existing ones in `apps/stnd.build/modules/manual/content/5-reference/`).

## Bleed taxonomy (the checklist)

Grep-hunt each type. Every finding gets a letter:

| Type | Name | Smell to grep for |
| :--- | :--- | :--- |
| A | Global plugin with baked assumption | a `packages/*` plugin/transform that assumes one app's URL shape, folder layout, or naming |
| B | Hardcoded origin/path | literal domains (`standard.garden`, `stnd.build`, `localhost:8089`…), absolute paths, port numbers in shared code |
| C | `globalThis` coupling | shared code reading/writing globals another package secretly set (`globalThis.__*`) |
| D | Implicit ordering dependency | code that only works because module X happens to load before Y, with nothing declaring it |
| E | App-policy constant in shared code | rate limits, price IDs, tier names, email addresses, brand strings baked into `packages/*` |
| F | Feature→feature import | one feature module importing another feature's internals (violates the import rules in packages/README.md) |
| G | Duplicated concern that drifts | the same logic (slug derivation, link parsing, CORS…) implemented twice |

## Execution workflow

1. **Load context.** Read the scoped code's README + manifest, and the `framework-bleed-audit.md` memory file.
2. **Hunt.** Run the taxonomy top to bottom over the scoped code. High-yield greps: app domain names, `localhost:\d+`, `globalThis\.`, `\|\| "` (string fallbacks — every `|| "literal"` in shared code is a suspect), `import .*@modules/` inside `packages/`, and brand strings ("Standard Garden", "Garden", app titles).
3. **Classify.** Letter + file:line + one sentence naming which second consumer breaks and how. If you can't name the second consumer that would break, it may be policy, not bleed — say so explicitly instead of forcing a finding.
4. **Fix or park.** Small fixes (config-drive a literal, delete a dead fallback): fix in-pass, doctrine-style — data to config, fail loud where a required value is now missing. Big ones: park with an explicit task in the owning README (`- [ ] … [priority:: N] [token_scale:: N] [created:: YYYY-MM-DD] [area:: framework]`).
5. **Verify.** `pnpm build` on at least **two** consumer apps (currently `stnd-gd` + `stnd-build`) — one app passing proves nothing about bleed. If a fix added a fatal error, plant a throwaway violating module, confirm the error fires with its docs link, then delete the test module.
6. **Record.** Update the audited package/module README (`last_audited`, findings noted) and the `framework-bleed-audit.md` memory file (progress + open items) in the same pass. If a fatal error was added, write its `5-reference/` manual page and link it from `5.1-reference-overview.md`.

## Output contract

- Every pass ends with: a classified findings list (letter + location + affected consumer), what was fixed vs. parked, two-app build verification result, and updated README/memory records.
- Never changed: behavior of code with no finding against it; `Quarantine/`/`Archive/` vault paths (not in scope anyway); anything under an `// @agents lock true` marker without permission.

## Examples

1. **"Audit @stnd/press for bleed."** → Read `packages/press/README.md` + memory file → run taxonomy greps over `packages/press/` → classify findings → fix small ones → build stnd-gd + stnd-build → update README + memory.
2. **"I just added a new app, can you check the framework holds?"** → Full-registry sweep in import order, prioritizing types B and E (the ones a new consumer trips first), plus `packages/account/auth.js` origin/fallback checks (flag, don't fix headless).
3. **"Should this module move into packages/?"** → Run the taxonomy on the module *as if it were already shared*: every app-specific literal or behavior it contains is a pre-promotion finding to fix before the move.
