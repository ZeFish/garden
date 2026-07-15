---
name: task-capture
description: Create and update README-based tasks with the repo's Obsidian metadata and state rules. Use when the user asks to add a task, reprioritize tasks, mark tasks complete/blocked, or "work priority X" from repo or package dashboards.
---

# Task Capture

Create, normalize, and update README checklist tasks so the Obsidian dashboards remain truthful and queryable across the monorepo.

## When to use this skill

- The user asks to add a new task.
- The user asks to update task status (`todo`, `in progress`, `done`, `blocked`, deferred).
- The user asks to work a specific queue (`priority 4`, `repo-wide priority 3`, etc.).
- The user asks to normalize missing task metadata.
- The user asks to move a task from one project README to another.

## Inputs

- User intent (create/update/move/reprioritize task).
- Scope target:
  - repo-wide dashboard (`README.md`)
  - Standard framework dashboard (`packages/README.md`)
  - specific app/package README
- Existing task line(s) and surrounding section.
- Required metadata format:
  - `[priority:: 1-5]` where `5` is highest urgency
  - `[token_scale:: 1-5]`
  - `[created:: YYYY-MM-DD]`
  - `[area:: ...]`

## Safety boundaries

- Do not create duplicate task lines for the same intent.
- Do not silently rewrite task wording beyond what is needed for clarity/state.
- Do not remove metadata fields that dashboards rely on.
- Do not mark tasks done unless the corresponding work is actually completed.
- Preserve README structure and local conventions; edit surgically.
- When code work is completed, ensure the corresponding README/docs sync is also represented in task/state updates.

## Execution workflow

1. **Locate the right source-of-truth README**
   - If user says "repo-wide", work in root `README.md`.
   - If user says "framework/standard/packages", work in `packages/README.md`.
   - If user names a project/package, work in that README first.

2. **Create or update the task line**
   - Use markdown checklist form: `- [ ] ...`.
   - Keep one task per line for query compatibility.
   - If splitting a broad task, create explicit child tasks.

3. **Attach/normalize metadata**
   - Ensure all open tasks have:
     - `[priority:: N]`
     - `[token_scale:: N]`
     - `[created:: YYYY-MM-DD]`
     - `[area:: ...]`
   - If missing and no user preference provided, default safely:
     - `priority:: 3`
     - `token_scale:: 3`
     - `created:: <today>`
     - `area:: app|framework|ops` from path/context

4. **Apply state changes explicitly**
   - Completed work: `- [x] ...`
   - Open work: `- [ ] ...`
   - Optional task-status keywords in prose are allowed, but checkbox state is authoritative for dashboards.
   - When a task is completed, update it in-place immediately (do not leave stale open state).

5. **Keep queues coherent**
   - Priority queues are semantic:
     - `5` critical now
     - `4` active/high
     - `3` planned/backlog
     - `2` maintenance
     - `1` nice-to-have
   - Reprioritize task metadata rather than duplicating tasks across queues.

## Output contract

- Task lines are valid markdown checkboxes.
- Metadata fields are present and machine-queryable.
- Task state in README reflects real status (especially done items).
- No duplicated or contradictory task entries introduced.

## Examples

1. **"Add a task to verify passkeys in stnd.gd."**
   - Add in `apps/stnd.gd/README.md` under open work:
   - `- [ ] Verify passkeys on real device ... [priority:: 4] [token_scale:: 2] [created:: 2026-07-14] [area:: app]`

2. **"Mark the audit backfill task done."**
   - Find the exact task line and switch `- [ ]` to `- [x]`.

3. **"Let's tackle repo-wide priority 4."**
   - Read root queue, execute tasks, and update each finished task to `- [x]` in its source README.
