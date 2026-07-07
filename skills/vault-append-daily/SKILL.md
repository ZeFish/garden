---
name: vault-append-daily
description: Appends a note or log entry to today's daily note in the Obsidian Vault. Use this when the user asks to log something, write to their journal, log a work session, or add a note to today's Obsidian daily note.
---

# Vault Append Daily

Appends an entry to today's daily note in the Atelier vault, conforming to the
**Standard daily-note format**.

## Execution Steps

1. **Determine the date and time:**
   - Look at the `<ADDITIONAL_METADATA>` block in the user's request to find the current local time.
   - Format the filename as `YYMMDD.md` (e.g. `260701.md` for July 1st, 2026).
   - Format the current time as `HH:MM` (e.g. `14:30`).
   - Determine the full ISO date (`YYYY-MM-DD`) and the human readable French date (e.g. `1 juillet`).

2. **Locate the file:**
   - The file path is `vault/Atelier/Logs/YYMMDD.md`.

3. **Check if the file exists:**
   - Use `view_file` to check.
   - If it does NOT exist, create it with `write_to_file` using this template:
     ```markdown
     ---
     title:
     aliases:
     created: YYYY-MM-DD
     modified: YYYY-MM-DD
     tags: [log]
     type: note
     publish: false
     visibility: private
     ---
     # <Day Month>

     ```

4. **Append the log entry:**
   - The entry MUST start with `## HH:MM #<tag>` (e.g. `## 14:30 #log`).
   - Pick a short contextual tag like `darkroom`, `vault`, `standard`, or default to `log`.
   - Write the message summarizing the work session warmly, in French.
   - Use `replace_file_content` to append to the END of the file. Do NOT overwrite existing entries.

**Example entry:**
```markdown
## 14:30 #standard

Refonte du système de tokens des thèmes : plus de fichier `_tokens.generated.scss`,
les variables CSS sont maintenant injectées directement dans chaque `.scss`.
```

## Important
- Always write in **French**.
- Use `view_file`, `replace_file_content`, and `write_to_file` directly — no external scripts.
