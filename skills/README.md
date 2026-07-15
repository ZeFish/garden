---
aliases: []
created: 2026-06-13 21:05
modified: 2026-07-15 10:55
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# Skills

This folder is the **single source of truth** for repo skills. A *“skill”* is a `SKILL.md` (what it does + when to use it) plus optional `scripts/`. Claude auto-discovers them; other agents are pointed here from their own config files.

## What’s here

| Skill | Does | Execution |
|---|---|---|
| `vault-log/` | Append a timestamped entry to today’s Obsidian daily note (`Logs/YYMMDD.md`) — creates the file if missing, formats with current time + Git status. | Purely text/manual via `replace_file_content` |
| `vault-cleanup/` | Strip emojis from markdown headers (H1–H6) and trim trailing whitespace, on a file or a directory (recursive). | Purely text/manual via `replace_file_content` |
| `note-design/` | Restyle a single note via the stnd-obsidian token engine — apply a named `theme:`, fonts, colors, rhythm; knows the ~36 themes + local fonts. Safe frontmatter merge. | Purely text/manual via `replace_file_content` |
| `project-init/` | Initializes context for a target project path (`apps/*`, `packages/*`) by loading root + local READMEs, commands, risk zones, and prioritized tasks before implementation starts. | Read-only kickoff + structured project brief |
| `task-capture/` | Creates/updates README-based tasks with required metadata (`priority`, `token_scale`, `created`, `area`) and correct checkbox state so Obsidian queues remain truthful. | Manual task-line editing via file edits |
| `audit-dashboard/` | Maintains README-based audit cadence and task metadata so the repo becomes a live Obsidian dashboard (overdue audits, task urgency, AI token scale). | Manual metadata normalization via file edits |
| `project-health-guardian/` | Runs monorepo health checks, reviews tsconfig/eslint warnings, verifies Vitest tests, and scans for long inline route scripts. | Manual verification steps via CLI + grep tools |
| `github-workflow-ops/` | Diagnoses and fixes GitHub Actions runner/secret/workflow issues (CI, release, deploy, sync), including `RUNNER_LABEL` toggling and token scope checks. | Manual verification + targeted workflow edits via CLI |
| `vault-tags/` | Queries and audits vault tags using the official `obsidian tags counts` CLI, grouping semantically redundant or bilingual tags (e.g., singular/plural, English/French) and merging them vault-wide. | Manual verification + replacement via CLI + grep tools |
| `align-agent-rules/` | Aligns all project-level agent instruction files (AGENTS.md, GEMINI.md, CLAUDE.md, and .github/copilot-instructions.md) to redirect back to the root README.md. | Automated execution via `node skills/align-agent-rules/scripts/align.mjs` |
| `framework-bleed-audit/` | Audits `@stnd/*` packages and shared modules for assumption bleed (one app's identity/origins/policy baked into shared code) using the doctrine + A–G taxonomy; fixes small findings doctrine-style, parks big ones, verifies on two consumer apps. | Manual grep-hunt + classified findings via CLI + file edits |

> These skills run from the repo root and locate the vault at `vault/`. They mutate files — verify with the user before performing bulk operations.

## The SKILL.md format (Anthropic *“Agent Skills”*)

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

### 3) Vault safety baseline
- Never edit `Quarantine/`.
- Never mutate `Archive/` unless the user explicitly confirms.
- Confirm before any large recursive mutation.
- Prefer dry-run first for bulk operations.
- Do not rewrite frontmatter structure unless explicitly requested.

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

For every non-Anthropic agent a *“skill”* degrades to **“a script + a note in that agent’s instruction file telling it the script exists and when to run it.”**

## How this repo makes them portable

1. **Source of truth:** `skills/<name>/` (this folder). Edit here only.
2. **Claude:** `.claude/skills/<name>` is a symlink → `../../skills/<name>`, so Claude
   auto-discovers them with zero duplication.
3. **Every other agent:** `AGENTS.md` — this repo’s declared *single source of truth*
   that Codex / Cursor / Gemini / Copilot are all told to read — has a **`## Skills`**    section listing each skill, its trigger, and the exact run command. So any agent can    execute the script even without native skill support.

To onboard another agent, point its native config at this folder (one line in `GEMINI.md` / `.cursor/rules/skills.mdc` / `.github/copilot-instructions.md`: *“skills live in `skills/` — run their scripts when the trigger matches”*).

## Add a new skill

1. `mkdir -p skills/my-skill`
2. Write `skills/my-skill/SKILL.md` (frontmatter + body with triggers and step-by-step instructions for the agent).
3. Run the alignment helper script to automatically create platform symlinks and rule redirections: `node skills/align-agent-rules/scripts/align.mjs`
4. Add a row to the **`## What’s here`** table in [`skills/README.md`](skills/README.md) to document its purpose.
