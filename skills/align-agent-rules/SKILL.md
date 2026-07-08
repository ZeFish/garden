---
name: align-agent-rules
description: Aligns all project-level agent instruction files (AGENTS.md, GEMINI.md, CLAUDE.md, and .github/copilot-instructions.md) to point back to the root README.md as the single source of truth.
---

# Align Agent Rules

This skill automates the configuration of a workspace's AI agent rules to redirect all agent clients to the project's root `README.md`.

## 1. When to use this skill

Use this skill when setting up a new project workspace or when checking that an existing workspace's agent rule files (for Claude, Gemini, Copilot, etc.) are correctly pointing to the root `README.md` as the single source of truth.

## 2. Inputs

* **Target Directory** (Optional): The directory containing the project to be aligned. Defaults to the current working directory.

## 3. Safety boundaries

* The script only mutates standard agent documentation/redirection files (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.github/copilot-instructions.md`).
* It does not touch any application source code files, configurations, or compiled build assets.
* It must not modify files inside `vault/` or `.git/`.

## 4. Execution workflow

1. Locate the target project directory.
2. Run the alignment helper script:
   ```bash
   node skills/align-agent-rules/scripts/align.mjs [path/to/project]
   ```
3. Verify that the files were successfully created or updated.

## 5. Output contract

The following files must be created or overwritten at the target root:
* **`AGENTS.md`**: Points to `./README.md`
* **`GEMINI.md`**: Points to `./README.md`
* **`CLAUDE.md`**: Points to `./README.md`
* **`.github/copilot-instructions.md`**: Points to `../../README.md`

Every generated file must contain redirection instructions and a markdown link indicating that `README.md` is the single source of truth.

## 6. Examples

Aligning the current project directory:
```bash
node skills/align-agent-rules/scripts/align.mjs
```

Aligning a specific sub-project:
```bash
node skills/align-agent-rules/scripts/align.mjs apps/stnd.gd
```
