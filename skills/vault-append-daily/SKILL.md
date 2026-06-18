---
name: vault-append-daily
description: Appends a note or log entry to today's daily note in the Obsidian Vault. Use this when the user asks to log something, write to their journal, log a work session, or add a note to today's Obsidian daily note.
---

# Vault Append Daily

Appends an entry to today's daily note in the Atelier vault, conforming to the
**Standard daily-note format** (`Kernel/Manual/Standard-Daily-Note.md`; canonical
implementation `scripts/journal.mjs`):

- daily note lives at `Atelier/Logs/YYMMDD.md`, created from the `[log]`
  frontmatter template if missing;
- each entry is its own `## HH:MM #tag` heading (LOCAL time), body underneath,
  appended in chronological order.

## Usage

```bash
node <path-to-skill-directory>/scripts/append.js --tag <tag> "Your log message."
```

- **`--tag`**: a short, contextual tag for the entry, no leading `#` (e.g.
  `darkroom`, `vault`, `standard`). Pick the tag that fits what the entry is
  about so the day can be filtered later. Defaults to `log` if omitted.
- The message is the body; multi-line is fine (pass via a `"$(cat <<'EOF' … EOF)"`
  sub-shell). When summarizing a work session, write it warmly in the user's
  voice (French fits this vault).

Example:

```bash
node .../scripts/append.js --tag darkroom "$(cat <<'EOF'
Étape 2 de Darkroom : le moteur accepte les TIFF et écrit le film/papier en métadonnée.
EOF
)"
```

Do not read or rewrite the daily note manually with edit/write tools unless the
user asks to edit a past entry — always append through this script so the format
stays consistent with `journal.mjs` and Darkroom's writer.
