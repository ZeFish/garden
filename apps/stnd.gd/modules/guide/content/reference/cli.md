---
title: "CLI Tools Reference"
aliases: []
created: 2026-06-20 14:03
modified: 2026-09-14 18:43
description: "Reference for the Standard Garden Command Line Interface"
mode: read
permalink: "reference/cli"
publish: true
tags: []
theme: 
type: note
visibility: public
order: 50
---

# CLI Tools Reference

The `standard` CLI tool allows you to interact with your Standard Garden from your terminal.

## Installation

```bash
# From within the monorepo (the CLI lives in packages/cli)
cd packages/cli
npm link
```

> **Status:** the CLI works but is the least battle-tested client — when in doubt, the [API](/guide/reference/api) is the source of truth.

## Setup

Before using the CLI, you must log in with your API Key.

```bash
standard login
```

*Prompts for your API Key (found in `::api` command).*

## Commands

### `standard whoami`

Displays the currently authenticated user details.

### `standard note`

Manage your notes.

#### `note send`

Create a new note.

```bash
standard note send "This is a new note"
```

#### `note read`

Read the most recent note.

```bash
standard note read
```

#### `note search`

Search your notes.

```bash
standard note search "query string"
```

#### `note random`

Get a random note from your database.

```bash
standard note random
```

#### `note edit`

Edit an existing note by ID.

```bash
standard note edit <note-id> "New content"
```

#### `note delete`

Delete a note by ID.

```bash
standard note delete <note-id>
```

---

## See Also

- [Frontmatter Schema Reference](/guide/style/frontmatter) - Complete guide to note metadata and options
- [API Documentation](/guide/reference/api) - REST API reference
