---
aliases: []
created: 2026-06-13 21:05
modified: 2026-07-06 23:01
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# Skills

This folder is the **single source of truth** for repo skills. A *“skill”* is a
`SKILL.md` (what it does + when to use it) plus optional `scripts/`. Claude
auto-discovers them; other agents are pointed here from their own config files.

## What’s here

| Skill | Does | Run |
|---|---|---|
| `vault-append-daily/` | Append a timestamped entry to today’s Obsidian daily note (`Logs/YYMMDD.md`) — creates the file if missing, stamps time + git status. | `node skills/vault-append-daily/scripts/append.js "message"` |
| `vault-cleanup/` | Strip emojis from markdown headers (H1–H6) and trim trailing whitespace, on a file or a directory (recursive). | `node skills/vault-cleanup/scripts/cleanup.js <path>` |
| `note-design/` | Restyle a single note via the stnd-obsidian token engine — apply a named `theme:`, fonts, colors, rhythm; knows the ~36 themes + local fonts. Safe frontmatter merge (backs up, never duplicates keys). | `node skills/note-design/scripts/set-tokens.mjs <note.md> theme=book accent=#b45309` |
| `project-health-guardian/` | Runs monorepo health checks, extracts warning/error signatures, and detects module-boundary drift (long inline route scripts), then updates a local registry so recurring issues are tracked and new issues are highlighted. | `node skills/project-health-guardian/scripts/health-check.mjs [--no-learn] [--strict]` |
| `*.skill` | The same skills packaged as zip bundles — a portable/distributable export. | unzip to install elsewhere |

> Both scripts run from the repo root and locate the vault at `apps/portfolio/vault`
> or `vault/`. They mutate files — confirm before running `vault-cleanup` on a
> large directory.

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

Rules of thumb: the folder name should equal `name`; the `description` is the
trigger (load it with keywords); `scripts/` are plain executables (node/bash/python)
the agent runs via the shell.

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

## Where each agent looks (the inconvenient truth)

There is **no universal folder every AI scans.** Each reads its own location, and
the `SKILL.md` format is Anthropic-specific:

| Agent | Discovers skills / instructions from |
|---|---|
| **Claude Code** | `.claude/skills/<name>/SKILL.md` (project) · `~/.claude/skills/` (personal) · plugin skills. Also `CLAUDE.md`/`AGENTS.md`, `.claude/agents/`, `.claude/commands/`. |
| **Gemini CLI** | `GEMINI.md` (context) · `.gemini/commands/*.toml` (custom commands). No `SKILL.md`. |
| **Cursor** | `.cursor/rules/*.mdc` (legacy `.cursorrules`). No `SKILL.md`. |
| **GitHub Copilot** | `.github/copilot-instructions.md`. |
| **Codex / Jules / most others** | `AGENTS.md`. |

For every non-Anthropic agent a *“skill”* degrades to **“a script + a note in that
agent’s instruction file telling it the script exists and when to run it.”**

## How this repo makes them portable

1. **Source of truth:** `skills/<name>/` (this folder). Edit here only.
2. **Claude:** `.claude/skills/<name>` is a symlink → `../../skills/<name>`, so Claude
   auto-discovers them with zero duplication.
3. **Every other agent:** `AGENTS.md` — this repo’s declared *single source of truth*
   that Codex / Cursor / Gemini / Copilot are all told to read — has a **`## Skills`**
   section listing each skill, its trigger, and the exact run command. So any agent can
   execute the script even without native skill support.

To onboard another agent, point its native config at this folder (one line in
`GEMINI.md` / `.cursor/rules/skills.mdc` / `.github/copilot-instructions.md`: *“skills
live in `skills/` — run their scripts when the trigger matches”*).

## Add a new skill

1. `mkdir -p skills/my-skill/scripts`
2. Write `skills/my-skill/SKILL.md` (frontmatter + body) and `scripts/*`.
3. Symlink for Claude: `ln -sfn ../../skills/my-skill .claude/skills/my-skill`
4. Add a row to the **`## Skills`** table in `AGENTS.md`.
5. (Optional) Package: `cd skills/my-skill && zip -r ../my-skill.skill . && cd -`

## Package / unpack

A `.skill` file is just a zip of the skill folder:

```sh
# pack
cd skills/<name> && zip -r ../<name>.skill . && cd -
# unpack (install into another project / agent)
unzip skills/<name>.skill -d <dest>/<name>
```
