# Scripts — Journal Helper

This folder contains small repository-level helper scripts. The main one is the Journal helper:

- `scripts/journal.mjs` — small CLI for daily journaling (creates `logs/YYMMDD.md`).

Why have a repo-level journal?

- Provides a single canonical place to log small progress notes for the whole monorepo
- Useful to share decisions, small experiments, and file-level notes without needing to create a full dev database note

Quick reference

- Append an entry to today's log

```bash
node scripts/journal.mjs "Added noise tokens and Compass overlay"
```

- Edit today's log in your `$EDITOR`

```bash
node scripts/journal.mjs edit
```

- View today's log

```bash
node scripts/journal.mjs view
```

- Logs are saved to `logs/YYMMDD.md` (YYMMDD uses 2-digit year, e.g. `260128.md`)

If you need other options, run the script with no args to get help or inspect `scripts/journal.mjs` directly.
