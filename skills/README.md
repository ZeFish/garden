---
aliases: []
created: 2026-06-13 21:05
modified: 2026-12-08
mode: read
publish: false
tags: []
theme: maker
type: note
visibility: private
---

# Skills

This folder is the **single source of truth for repo/codebase skills** — skills that operate on this monorepo (apps, packages, CI, agent config). A *"skill"* is a `SKILL.md` (what it does + when to use it) plus optional `scripts/`. Two folder symlinks point here, so a new skill is picked up automatically with nothing to link by hand: `.claude/skills → ../skills` (Claude Code) and `.agents/skills → ../skills` (Antigravity / Gemini). Each skill must sit one level deep (`skills/<name>/SKILL.md`); a nested folder is not discovered. The vault does the same with its own set (`Kernel/skills/`, linked from its `.claude/skills` and `.agents/skills`).

**2026-09-12 — split from vault skills.** This folder used to also hold skills that operate on the Obsidian vault (`vault-log`, `vault-cleanup`, `note-design`, `vault-tags`, `task-capture`, `audit-dashboard`, `vie-de-famille`, `attachment-sentinel`, `transcription`). Those now live in the vault itself, at `Kernel/skills/` in Atelier — they're vault concerns, not codebase concerns, and mixing the two was confusing. If you're looking for one of those, it's not here anymore.

## What's here

| Skill | Does | Execution |
|---|---|---|
| `project-health-guardian/` | Runs monorepo health checks (`pnpm check`, `pnpm test`, `pnpm boundaries`, `pnpm check:dead-refs`) and scans `.astro` routes for long inline `<script>` blocks. | Read-only CLI verification + grep scan |
| `github-workflow-ops/` | Diagnoses and fixes GitHub Actions runner/secret/workflow issues (CI, release, deploy, sync), including `RUNNER_LABEL` toggling and token scope checks. | Manual verification + targeted workflow edits via CLI |
| `framework-bleed-audit/` | Audits `@stnd/*` packages and shared modules for assumption bleed (one app's identity/origins/policy baked into shared code) using the doctrine + A–G taxonomy; fixes small findings doctrine-style, parks big ones, verifies on two consumer apps. | Manual grep-hunt + classified findings via CLI + file edits |
| `standard/` | Guides building, extending, and reviewing apps, vertical-slice modules, components, and themes on the Standard framework (`@stnd/*`) while enforcing Law #4, `@stnd/styles` token discipline, and `pnpm check` verification. | Declarative engineering guide + verification checklist |

> These skills run from the repo root. They mutate files — verify with the user before performing bulk operations.

## The SKILL.md format (Anthropic *"Agent Skills"*)

```md
---
name: my-skill
description: One line — WHAT it does and WHEN to use it. This is the only thing
  the agent sees until it decides to load the skill, so front-load the triggers
  ("Use when the user asks to ...").
---

# My Skill

Markdown instructions for the agent. Reference scripts by relative path. Keep the
body short and link out to scripts/extra files for detail (progressive disclosure).
```

Rules of thumb: the folder name should equal `name`; the `description` is the trigger (load it with keywords); `scripts/` are plain executables (node/bash/python) the agent runs via the shell.

## Skill quality standard (v1)

Use this checklist before considering a skill ready.

### 1) Contract clarity
- `description` must include both **what it does** and **when to trigger it**.
- `name` must match folder name exactly.
- `SKILL.md` must define an explicit output/behavior contract (what changes, what must never change).

### 2) Required SKILL.md sections
Every skill should include, in this order:
1. **When to use this skill**
2. **Inputs**
3. **Safety boundaries**
4. **Execution workflow**
5. **Output contract**
6. **Examples**

### 3) Repo safety baseline
- Confirm before any large recursive mutation.
- Prefer dry-run first for bulk operations.
- Do not rewrite config structure unless explicitly requested.

### 4) Script ergonomics baseline
- Support `--dry-run` when the script can mutate many files.
- Print a concise summary (`visited`, `changed`, `skipped`).
- Exit non-zero on invalid paths/arguments.
- Avoid destructive defaults.

### 5) Language and portability
- Keep `SKILL.md` in English for cross-agent portability.
- Keep commands copy-pastable from repo root.

### 6) Documentation sync conduct (mandatory)
- Skills that touch code must include an explicit reminder to sync docs in the same pass.
- "Sync docs" means: update the local README, keep frontmatter coherent (`modified`, audit/task metadata where applicable), and update related manual/reference pages if behavior changed.
- Task/state skills must mark completed work in-source (`- [x]`) instead of leaving stale open tasks.

## Where each agent looks (the inconvenient truth)

There is **no universal folder every AI scans.** Each reads its own location, and the `SKILL.md` format is Anthropic-specific:

| Agent | Discovers skills / instructions from |
|---|---|
| **Claude Code** | `.claude/skills/<name>/SKILL.md` (project) · `~/.claude/skills/` (personal) · plugin skills. Also `CLAUDE.md`/`AGENTS.md`, `.claude/agents/`, `.claude/commands/`. |
| **Gemini CLI** | `GEMINI.md` (context) · `.gemini/commands/*.toml` (custom commands). No `SKILL.md`. |
| **Cursor** | `.cursor/rules/*.mdc` (legacy `.cursorrules`). No `SKILL.md`. |
| **GitHub Copilot** | `.github/copilot-instructions.md`. |
| **Codex / Jules / most others** | `AGENTS.md`. |

For every non-Anthropic agent a *"skill"* degrades to **"a script + a note in that agent's instruction file telling it the script exists and when to run it."**

## How this repo makes them portable

1. **Source of truth:** `skills/<name>/` (this folder). Edit here only.
2. **Agents & Claude Code:** `.agents/skills` is symlinked directly to `../skills`, and `.claude/skills/<name>` is symlinked to `../../skills/<name>`. When adding a skill, create its Claude symlink (`ln -s ../../skills/<name> .claude/skills/<name>`); when retiring one, remove the matching symlink and table row in the same pass.
3. **Every other agent:** `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.github/copilot-instructions.md` are static redirect stubs pointing back to `README.md`. They don't list individual skills.

To onboard another agent, point its native config at this folder (one line in `GEMINI.md` / `.cursor/rules/skills.mdc` / `.github/copilot-instructions.md`: *"skills live in `skills/` — run their scripts when the trigger matches"*).

## Add a new skill

1. `mkdir -p skills/my-skill`
2. Write `skills/my-skill/SKILL.md` (frontmatter + body with triggers and step-by-step instructions for the agent).
3. Symlink it for Claude Code: `ln -s ../../skills/my-skill .claude/skills/my-skill`
4. Add a row to the **`## What's here`** table in [`skills/README.md`](README.md) to document its purpose.

When you retire a skill: delete `skills/<name>/`, then delete the matching `.claude/skills/<name>` symlink and table row in the same pass — nothing checks for orphaned symlinks automatically, so it's on you.
