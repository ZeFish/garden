---
aliases: []
created: 2026-06-10 07:27
modified: 2026-06-20 15:17
mode: read
publish: false
tags: []
theme: 
type: note
visibility: private
---

# Utopie — Gemini Instructions

> **Read [`AGENTS.md`](AGENTS.md) at the repository root. It is the single source of truth.**

This file exists because Gemini CLI looks here automatically. Everything you need —
architecture, rules, patterns, file locations, vocabulary, and **skills** — lives in
`AGENTS.md`. Treat it as authoritative; this file only points at it.

@AGENTS.md

## Skills

Reusable scripts live in the top-level `skills/` folder (see `skills/README.md`).
The **`## Skills`** section of `AGENTS.md` lists each one with its trigger and exact
run command — when a user request matches a trigger, run the matching script via the
shell. Example:

```bash
node skills/vault-append-daily/scripts/append.js "log message"
```
