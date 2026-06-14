---
name: attachment-sentinel
description: Monitor, diagnose, and repair broken attachment links within the Obsidian vault, so notes never lose their connection to images and files even when moved. Use this when an image or PDF link is broken, after moving notes or attachments, or to audit the vault for missing or orphaned attachments.
disable-model-invocation: false
tags: [kernel]
---


# Attachment Sentinel

This skill is designed to maintain the integrity of file attachments (primarily images and PDFs) within the Obsidian vault. It acts as an automated "gardener" for links that use direct or relative paths.

**Note**: Audio files (`.m4a`) are transient and deleted after transcription. They should be ignored by this sentinel.

## Core Mandates

1.  **Identify Broken Links**: Detect internal links (e.g., `![[250811_1457_image.jpg]]` or `[description](path/to/file.pdf)`) where the target file no longer exists at the specified location.
2.  **Global Vault Search**: When a file is missing from its expected path, perform a vault-wide search using the filename to locate its new position.
3.  **Surgical Repair**: Update the path in the source note to point to the correct new location.
4.  **Enforce Conventions**: Respect the "Custom Attachment" plugin rules (e.g., storing attachments in sub-folders named after the note or in a centralized `attachments/` folder).

## Diagnostic Workflow

1.  **Scan Phase**:
    - Use `grep_search` to find all attachment patterns.
    - Verify file existence for each match using `ls` or `glob`.
    - Optionally use **Obsidian CLI** commands if available for advanced vault operations.
2.  **Recovery Phase**:
    - If a file is missing, use `glob` with the filename only (e.g., `**/filename.jpg`) to find it elsewhere in the vault.
    - If multiple versions exist, prioritize the one in the most logical folder (e.g., an `attachments` folder near the note).
3.  **Fix Phase**:
    - Use `replace` to update the broken path with the verified one.
    - Use **Obsidian CLI** to trigger URI-based actions or refresh the vault state if needed.
    - Log the change in the `Logs/` for user review.

## Knowledge Base

- **Custom Attachment Logic**: The user follows a strict archival rule for attachments:
  `Archive/Chapitre ${date:{momentJsFormat:"YY"}}/attachments/${noteFileName}/${originalAttachmentFileName}`
  *(e.g., For a note in 2026, attachments go to `Archive/Chapitre 26/attachments/NoteName/image.jpg`)*
- **Root Directories**:
    - Primary archival path: `Archive/Chapitre YY/attachments/`

## Usage Instructions

Whenever the user mentions a "missing image," "broken link," or "broken attachment," activate this skill to perform a vault-wide audit and repair session.
