---
title: "CLI Documentation"
description: "Reference for the Standard Garden Command Line Interface"
---

# Standard Garden CLI

The `standard` CLI tool allows you to interact with your Standard Garden from your terminal.

## Installation

```bash
# From within the repository
cd apps/cli
npm link
```

## Setup

Before using the CLI, you must log in with your API Key.

```bash
standard login
```

_Prompts for your API Key (found in `::api` command)._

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

- [Frontmatter Schema Reference](/docs/frontmatter-schema) - Complete guide to note metadata and options
- [API Documentation](/docs/api) - REST API reference
