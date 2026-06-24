---
name: journal
description: Appends a Standard project journal entry to today's daily note in the Obsidian Vault. Use this when the user asks to log something, write to their journal, log a work session, or add a note to today's Obsidian daily note.
---

# Journal Skill

Appends a stamped journal entry to today's daily note in the Atelier vault (located at `Atelier/Logs/YYMMDD.md`), conforming to the **Standard daily-note format**.

## Usage

```bash
node skills/journal/scripts/journal.mjs "Your entry text"
```

Or pass via pipe stdin:
```bash
echo "Multi-line entry" | node skills/journal/scripts/journal.mjs
```

Or print today's daily note content:
```bash
node skills/journal/scripts/journal.mjs view
```
