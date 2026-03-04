# Development Journal Helper

This project contains a tiny script to keep short development journaling notes.

Location:

- Script: `apps/stnd.gd/src/scripts/journal.mjs`
- Logs (default): `logs/YYMMDD.md` at repository root (two-digit year format: `YYMMDD` — e.g. `260128.md`)
  - The script will fall back to `apps/stnd.gd/logs/` if the repo-root `logs/` cannot be discovered.

Why:

- Quick way to capture the journey of a small change (what, why, files touched)
- Keeps a human-friendly changelog of incremental work
- Easy to append or open today's note from the terminal

Usage examples:

- Append a short entry to today's log:

  ```bash
  # append a single-line note
  node src/scripts/journal.mjs "Added noise tokens and compass overlay"
  ```

- Append by piping content:

  ```bash
  echo "More context and details on the change\n- files: ..." | node src/scripts/journal.mjs
  ```

- Edit the full note for today in your $EDITOR:

  ```bash
  node src/scripts/journal.mjs edit
  ```

- View today's note in the terminal:

  ```bash
  node src/scripts/journal.mjs view
  ```

- Append to a specific date (YYMMDD or YYYYMMDD):

  ```bash
  node src/scripts/journal.mjs date 260127 "Note for Jan 27"
  ```

- List all logs:

  ```bash
  node src/scripts/journal.mjs list
  ```

Implementation details:

- Creates the `logs` directory at the repo root if discovered, otherwise falls back to `apps/stnd.gd/logs`.
- New daily files get a header with the ISO date and a created timestamp
- Each appended entry is timestamped (HH:MM) and includes any detected git info (current commit and changed files when available)

If you'd like, I can:

- Add a `npm run journal` script to the repo-level package.json for convenience
- Add a simple alias to open entries directly in the project editor (VS Code)
- Wire this script to auto-generate a proper development note in the dev DB (requires the dev server running)

Let me know which of those you'd like me to add next.
