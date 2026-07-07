---
name: vault-cleanup
description: Safely normalizes markdown note formatting in the Atelier vault (remove emojis from ATX headers and trim trailing whitespace). Use when the user asks to clean up note formatting in one file or a scoped folder.
---

# Vault Cleanup

Normalises markdown note formatting in the Atelier vault. Two transformations only:

1. Remove emoji glyphs from ATX headers (`#` to `######`), outside fenced code blocks.
2. Trim trailing spaces and tabs at line end.

## When to use

- User asks to normalise note formatting.
- User asks to remove emojis from note titles/headings.
- User asks to clean a specific note or folder.

## Safety boundaries

- Never edit `Quarantine/`.
- Do not edit `Archive/` unless the user explicitly confirms.
- Confirm before running on broad paths (vault root, `Logs/`, `Journal/`, high-volume folders).
- Do not change frontmatter keys, note content semantics, filenames, or links.

## Execution workflow

1. **Resolve the target** — confirm exact file or folder path with the user.
2. **Preview first** — for directories, use `list_dir` to count files and report scope before making any changes. Stop and confirm if the scope is large.
3. **Process each file** using `view_file` then `replace_file_content`:
   - Read the file content.
   - Strip emoji characters from lines that start with one or more `#` followed by a space (ATX headers), but skip lines inside fenced code blocks (` ``` ` delimiters).
   - Trim trailing whitespace from every line.
   - Only write back if changes were actually made.
4. **Report** a summary: files visited, files changed, headers cleaned, trailing-space trims, files skipped.

## Emoji detection

Match any Unicode emoji codepoint range, including but not limited to:
- `\u{1F000}-\u{1FFFF}` (emoji proper)
- `\u{2600}-\u{26FF}` (misc symbols)
- `\u{2700}-\u{27BF}` (dingbats)
- Variation selectors `\uFE0F`

Strip the emoji and any surrounding whitespace, preserving the `#` prefix and remaining text.

**Example:** `## 🎨 Design` → `## Design`

## Important

- Process files one by one using `view_file` + `replace_file_content`. No external scripts.
- Only apply the two documented transformations — nothing else.
