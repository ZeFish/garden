---
name: vault-cleanup
description: Safely normalizes markdown note formatting in the Atelier vault (remove emojis from ATX headers and trim trailing whitespace). Use when the user asks to clean up note formatting in one file or a scoped folder.
---

# Vault Cleanup

This skill provides a safe formatter for markdown notes in the Atelier vault.
It performs two transformations only:

1. Remove emoji glyphs from ATX headers (`#` to `######`) outside fenced code blocks.
2. Trim trailing spaces and tabs at line end.

## When to use this skill

- The user asks to normalize note formatting.
- The user asks to remove emojis from note titles/headings.
- The user asks to clean a specific note or a specific active folder.

## Inputs

- **Required**: target path (file or folder).
- **Optional**: `--dry-run` to preview without writing changes.
- **Optional**: `--include-archive` only when the user explicitly confirms archive mutation.

## Safety boundaries

- Never edit `Quarantine/`.
- Do not edit `Archive/` unless the user explicitly confirms and you pass `--include-archive`.
- Confirm before running recursively on broad paths (vault root, `Logs/`, `Journal/`, or any high-volume folder).
- Prefer `--dry-run` first for directory-wide operations.
- Do not change frontmatter keys, note content semantics, filenames, or links.

## Execution workflow

1. Resolve the user target path.
2. If the target is large or recursive, run `--dry-run` first and report scope.
3. Run the cleanup script on the exact confirmed path.
4. Report summary counts and any skipped paths.

## Output contract

After a successful run, the script reports:
- `Visited files`
- `Changed files`
- `Headers cleaned`
- `Trailing-space trims`
- `Skipped paths`

No other transformations are allowed.

## Examples

```bash
# Single file
node Kernel/ia/skills/vault-cleanup/scripts/cleanup.js "Logs/260609.md"

# Folder preview (no writes)
node Kernel/ia/skills/vault-cleanup/scripts/cleanup.js "Logs" --dry-run

# Explicit archive run (requires prior user confirmation)
node Kernel/ia/skills/vault-cleanup/scripts/cleanup.js "Archive/Chapitre 26/Logs" --include-archive
```
