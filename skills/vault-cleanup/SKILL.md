---
name: vault-cleanup
description: Cleans up formatting in Obsidian Vault markdown files. Use this when the user asks to clean up notes, remove emojis from headers, or standardize text formatting across their vault or specific files.
---

# Vault Cleanup

This skill provides a script to standardize and clean up markdown files in the user's Obsidian Vault. Currently, it removes emojis from markdown headers (H1-H6) and trims trailing whitespace.

## Usage

To clean up a specific file or all files in a directory:

1. Execute the provided script using the `run_shell_command` tool.
2. Pass the path to the file or directory as an argument.

```bash
node <path-to-skill-directory>/scripts/cleanup.js "apps/portfolio/vault/Logs/260609.md"
```

You can pass a directory to process all `.md` files within it recursively:

```bash
node <path-to-skill-directory>/scripts/cleanup.js "apps/portfolio/vault/Logs"
```

Always confirm with the user before running the cleanup script on a large directory (like the root of the vault) since it mutates files en masse.
