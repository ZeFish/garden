---
title: Standard Voice (Obsidian)
aliases:
  - obsidian-standard-voice
created: 2026-11-22
modified: 2026-12-08
maturity: sprout
mode: read
publish: false
status: active
tags:
  - project
  - obsidian
theme: maker
type: project
visibility: private
---

# Standard Voice

Lightweight Obsidian plugin with two focused gestures:

1. **Clean** (`Clean selection to Standard Markdown` / `Clean current note to Standard Markdown`): transforms raw voice transcripts or chat copy-pastes into clean Standard Markdown while preserving YAML frontmatter and fenced code blocks.
2. **Listen** (`Read current note aloud` / `Read selection aloud`): reads notes aloud via **Gemini 2.5 Flash TTS** (default) or **ElevenLabs**, with per-paragraph SHA-256 local audio caching, automatic `voice-cached` frontmatter tagging (removed when clearing the note cache) for Obsidian Bases, prefetching, a `@stnd/styles` glass transport pill, active paragraph highlighting, click-to-jump, and browser `speechSynthesis` fallback when no API key is configured.

## Commands

- `Clean selection to Standard Markdown`
- `Clean current note to Standard Markdown`
- `Read current note aloud`
- `Read selection aloud`
- `Play / Pause reading`
- `Stop reading`
- `Clear voice cache for current note`
- `Prune orphaned voice cache`

## Development

```bash
pnpm --filter obsidian-standard-voice test
pnpm --filter obsidian-standard-voice check
pnpm --filter obsidian-standard-voice build
```
