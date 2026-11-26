---
name: project-init
description: Initialize working context for a specific repo project path (`apps/*`, `packages/*`, `atelier/*`). Use when the user signals focus on a project (for example "let's work on apps/<name>", "can we talk about <project>", "continue <project>", or "focus on atelier/homelab") and the agent needs a reliable brief before coding.
---

# Project Init

Boot a clean, repeatable project context before implementation work.

## When to use this skill

- The user says "let's work on apps/<project>".
- The user says "start on packages/<package>".
- The user says "focus on atelier/<project>" (for example `atelier/homelab`).
- The user asks to continue work on one project and wants quick context loading.
- The user asks "what do you need to know first?" for a project area.

## Trigger language patterns

Treat all of these as valid kickoff intents when they reference a project path or a clear project name:

- "let's work on ...", "let's do ..."
- "can we talk about ...", "let's discuss ..."
- "continue ...", "go back to ..."
- "focus on ...", "switch to ..."
- "review ...", "audit ...", "check ..."
- "help me with ..." (when followed by `apps/*`, `packages/*`, `atelier/*`, or a known project name)

If the phrase is exploratory (for example "can we talk about apps/reveal"), still run initialization first, then proceed with analysis/discussion.

If multiple targets match, ask a single disambiguation question before loading context.

## Inputs

- Target path (for example `apps/reveal`, `apps/stnd.gd`, `packages/core`, `atelier/homelab`).
- Root repo conventions from `README.md`.
- Target folder README (project/package source of truth).
- Related task queues in root `README.md` and `packages/README.md` when relevant.

## Safety boundaries

- Do not implement changes during initialization unless explicitly requested.
- Do not mutate project files during read-only kickoff.
- Do not assume commands; read package scripts/config first.
- If target path has no README, report that and create one only if the user asks.

## Execution workflow

1. **Resolve target**
   - Confirm the folder exists.
   - Identify type: app, package, atelier project (`atelier/*`), or other workspace unit.

2. **Load required context**
   - Read root `README.md` (global rules + dashboard model).
   - Read target README (status, architecture, local commands, open tasks).
   - Read immediate project manifests/config as needed (`package.json`, key config files).

3. **Extract operational brief**
   - Purpose and current status.
   - Correct local commands to run.
   - High-risk files/zones.
   - Open tasks with priority metadata.
   - Any blockers or missing docs.

4. **Produce kickoff output**
   - One concise "project initialized" summary.
   - Ready-to-execute task shortlist (usually priority 5/4 first, then 3).
   - Explicitly state if metadata/docs are incomplete.

5. **Handoff into execution**
   - On user confirmation, proceed into implementation while tracking inline task checkboxes (`- [ ]` / `- [x]`) and metadata (`[priority:: N] [token_scale:: N] [created:: YYYY-MM-DD] [area:: ...]`) directly in the target project's `README.md`.
   - Keep task checkbox state updated as work completes.
   - Enforce sync conduct during execution: code changes must update local README/frontmatter and related docs in the same pass.

## Output contract

- The user gets a reliable project brief before coding starts.
- The brief includes commands, risks, and prioritized tasks.
- No silent assumptions about tooling or architecture.

## Examples

1. **"Let's work on apps/reveal."**
   - Read root README + `apps/reveal/README.md` + local manifest.
   - Return status, commands, risk zones, and top tasks.

2. **"Start on packages/core."**
   - Read root README + `packages/core/README.md`.
   - Return package responsibilities, scripts, and queued work.

3. **"Continue stnd.gd."**
   - Reinitialize with `apps/stnd.gd/README.md` and current task queues before edits.
