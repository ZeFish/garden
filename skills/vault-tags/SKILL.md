---
name: vault-tags
description: Audit, organize, and merge similar or redundant tags in the Obsidian vault (such as singular/plural, capitalization, or French/English variations). Use when the user asks to clean up, consolidate, or merge tags in their vault.
---

# Vault Tags (Consolidation & Cleanup)

Audit all tags in the vault using the Obsidian CLI and clean them up by merging redundant, misspelled, bilingual, or slightly varied tags into a single clean canonical tag.

## When to use this skill

- The user wants to organize, clean, or merge tags in the vault.
- The user points out similar/duplicate tags (e.g., `#souvenir` and `#Souvenirs`) and wants to unify them.

## Safety boundaries

- **Always request user approval** before running replacements across the vault. Present the proposed mapping (e.g., `#old-tag` ➔ `#new-tag`) first.
- Never edit `Quarantine/`.
- Do not mutate `Archive/` unless explicitly approved by the user.
- Do not change note content semantics, filenames, or links.

## Execution workflow

1. **Audit existing tags:**
   - Propose and run `obsidian tags counts` to fetch the list of all tags currently indexed in the vault along with their frequencies.

2. **Propose semantic groupings:**
   - Review the tag list to identify clusters of redundant tags:
     - Case/plural differences (e.g., `#souvenir` / `#Souvenirs`, `#leadership` / `#Leadership`).
     - Spelling or translation variants (e.g., `#spektrafilm` / `#Spectrofilm`, `#parenting` / `#parentalité`).
     - Synonyms or highly related tags where broad categorization is preferred (e.g., `#color` / `#colorpalette` / `#couleurs`).
   - Group them under a proposed canonical tag (e.g., merging all color variants under `#color`).
   - Present the group mappings to the user and ask for explicit approval.

3. **Find notes containing the old tags:**
   - For each old tag to be merged, use `grep_search` to find all notes in `vault/` containing the tag. Search for both:
     - Frontmatter occurrences (e.g., `tags: [..., old-tag, ...]` or `  - old-tag`).
     - Inline occurrences (e.g., `#old-tag` in the note body).

4. **Perform replacements:**
   - Read each note using `view_file` and replace the tag with `replace_file_content`.
   - **Frontmatter adjustments:**
     - Replace `old-tag` with the canonical `new-tag`. If the canonical tag is already in the tag list for that note, safely remove `old-tag` without creating duplicates.
   - **Inline adjustments:**
     - Replace `#old-tag` with `#new-tag` in the note body.
     - Use word-boundary logic to ensure you only replace exact matches (e.g. replacing `#port` should not touch `#portfolio` or `#import`).
     - Ignore any matches inside fenced code blocks (` ``` ` blocks).

5. **Verify and Report:**
   - Run `obsidian tags counts` again to verify that the old tags have been successfully cleaned up.
   - Output a clear summary of:
     - Number of tags consolidated.
     - Number of notes updated.
