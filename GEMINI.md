---
aliases: []
created: 2026-06-10 07:27
modified: 2026-07-05 18:44
mode: read
publish: false
tags: []
theme: kernel
type: note
visibility: private
---

# Gemini Instructions

> [!important]
> **→ Read [`README.md`](./README.md). It is the single source of truth**

This file exists because Gemini CLI looks here automatically. Everything you need — architecture, rules, patterns, file locations, vocabulary, and **skills** — lives in `AGENTS.md`. Treat it as authoritative; this file only points at it.

@AGENTS.md

## Skills

Reusable skills live in the top-level `skills/` folder (see `skills/README.md`). These are now purely declarative text-only instructions that you should execute using your native file editing tools (such as `view_file` and `replace_file_content`) rather than running command line scripts. Check the triggers inside each skill's `SKILL.md`.
