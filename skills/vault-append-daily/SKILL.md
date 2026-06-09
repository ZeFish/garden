---
name: vault-append-daily
description: Appends a note or log entry to today's daily note in the Obsidian Vault. Use this when the user asks to log something, write to their journal, or add a note to today's Obsidian daily note.
---

# Vault Append Daily

This skill provides a script to append notes to the user's daily note in their Obsidian Vault. It automatically finds the `Logs` directory in the vault, formats the daily note name (e.g. `YYMMDD.md`), creates the file if it doesn't exist, and appends the user's message along with the current time and git status.

## Usage

To append a note to today's daily log:

1. Execute the provided script using the `run_shell_command` tool.
2. Pass the note content as a string argument to the script.

```bash
node <path-to-skill-directory>/scripts/append.js "Your log message goes here."
```

If the message is long or contains multiple lines, make sure to escape the quotes properly or use a sub-shell/echo pattern if necessary, though passing it as an argument usually works best.

Do not attempt to read or rewrite the daily note manually using `replace` or `write_file` unless the user specifically asks you to edit a past entry. Always use this script for appending to today's log.
