---
name: vault-append-daily
description: Appends a note or log entry to today's daily note in the Obsidian Vault. Use this when the user asks to log something, write to their journal, log a work session, or add a note to today's Obsidian daily note.
---

# Vault Append Daily

Appends an entry to today's daily note in the Atelier vault, conforming to the
**Standard daily-note format**.

## Execution Steps

When triggered, you must perform the following actions using your native file editing tools (e.g. `view_file`, `replace_file_content`, `write_to_file`):

1. **Determine the date and time:**
   - Look at the `<ADDITIONAL_METADATA>` block in the user's request to find the current local time.
   - Format the filename as `YYMMDD.md` (e.g. `260701.md` for July 1st, 2026).
   - Format the current time as `HH:MM` (e.g. `14:30`).
   - Determine the full ISO date (`YYYY-MM-DD`) and the human readable French date (e.g. `1 juillet`).

2. **Locate the file:**
   - The file path is `vault/Atelier/Logs/YYMMDD.md`.

3. **Check if the file exists:**
   - Use your file tools to check if `vault/Atelier/Logs/YYMMDD.md` exists.
   - If it DOES NOT exist, create it with the following template:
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
   - The log entry MUST start with `## HH:MM #<tag>` (e.g. `## 14:30 #log`).
   - Pick a short contextual tag (no leading `#`) like `darkroom`, `vault`, `standard`, or default to `log`.
   - Write the message summarizing the work session warmly in the user's voice, using French.
   - Use `replace_file_content` to append this block to the END of the file (or `write_to_file` if creating it for the first time). Do NOT overwrite existing entries.

**Example Entry:**
```markdown
## 14:30 #darkroom

Étape 2 de Darkroom : le moteur accepte les TIFF et écrit le film/papier en métadonnée.
```

## Important
- **Always** write the message in French.
- Use your file editing tools directly. Do not use external scripts to accomplish this task.
