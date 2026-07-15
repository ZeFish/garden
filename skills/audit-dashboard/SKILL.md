---
name: audit-dashboard
description: Maintain the README-based Obsidian audit dashboard for apps, packages, and modules. Use when the user asks to add or update audit cadence fields, enrich README tasks with priority/token metadata, surface overdue reviews, or build a repo dashboard from markdown.
---

# Audit Dashboard

Turn README frontmatter and task fields into a live Obsidian dashboard for repo health, stale work, and review cadence.

## When to use this skill

- The user wants a dashboard of apps/packages/modules inside Obsidian.
- The user asks to add or normalize `last_audited`, `next_audit`, or audit cadence fields.
- The user wants open README tasks to carry metadata like priority, age, or expected AI effort.
- The user wants to surface overdue reviews or stale high-value tasks.
- The user wants recurring repo reminders without introducing another project-management app.

## Inputs

- Target scope: one README, a folder of READMEs, or the whole repo.
- Existing frontmatter in each README.
- Existing open tasks (`- [ ]`) in README sections such as *What’s next*.

## Safety boundaries

- Do not mass-edit README tasks without clear scope.
- Preserve existing prose, ordering, and task wording unless cleanup is requested.
- Only add metadata fields that are documented in the root `README.md`.
- Do not invent fake exact dates for old tasks; if unknown, use today only when explicitly requested as a normalization pass.

## Execution workflow

1. **Normalize project-level audit fields**
   - Ensure frontmatter uses:
     - `last_audited`
     - `audit_interval_days`
     - `next_audit`
     - `audit_priority`
   - Default cadence to `90` days unless the user asks otherwise.
   - Use `audit_priority` as a numeric scale (`1-5`, where `5` is highest review urgency).

2. **Normalize task metadata**
   - For README tasks, append inline fields when useful:
     - `[priority:: 1-5]`
     - `[token_scale:: 1-5]`
     - `[created:: YYYY-MM-DD]`
     - `[area:: ops|release|docs|ui|infra|framework|…]` (optional)
   - Keep `priority` and `token_scale` separate:
     - `priority` = urgency / importance
     - `token_scale` = expected AI/code effort

3. **Interpret token scale consistently**
   - `1` = tiny / single-file / under ~2k tokens
   - `2` = small / localized / ~2k-8k tokens
   - `3` = medium / multi-file / ~8k-20k tokens
   - `4` = large / cross-cutting / ~20k-50k tokens
   - `5` = major / architecture / multi-session

4. **Surface dashboard-ready outputs**
   - Prefer root README conventions over creating new dashboard files unless the user explicitly asks for a dashboard note by path/name.
   - When summarizing, group findings into:
     - overdue audits
     - high-priority small tasks
     - low-priority large tasks
     - aging tasks with no recent audit

5. **Keep the source of truth local**
   - The README remains the canonical project note.
   - Obsidian queries and dashboards read from the markdown; they do not become the source of truth.

## Output contract

- If the skill edits files, it leaves:
  - valid frontmatter
  - readable task lines
  - no duplicated audit fields
- If the skill only audits, it returns:
  - overdue items
  - missing fields
  - suggested metadata additions

## Examples

1. **“Add a 90-day audit system to the repo.”**
   - Add `audit_interval_days`, `next_audit`, and `audit_priority` to target READMEs.

2. **“Make the README tasks smarter for AI work.”**
   - Add `[priority:: ...]`, `[token_scale:: ...]`, and `[created:: ...]` to open tasks.

3. **“Show me what is stale in Obsidian.”**
   - Audit `next_audit` dates and identify overdue README tasks sorted by priority and token scale.
