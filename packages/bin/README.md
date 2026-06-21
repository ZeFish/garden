---
title: "@stnd/bin"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/cli

A command-line interface for managing your Standard Garden ecosystem.

[![npm version](https://badge.fury.io/js/%40stnd%2Fcli.svg)](https://badge.fury.io/js/%40stnd%2Fcli)

## Installation

```bash
npm install -g @stnd/cli
# or
npx @stnd/cli
```

## Setup

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Link globally (optional):**
   ```bash
   npm link
   ```

## Configuration

Set the API URL (optional, defaults to `https://api.standard.garden`):

```bash
export STANDARD_API_URL=https://api.standard.garden
```

## Authentication

Before using the CLI, you need to authenticate with your API key:

```bash
stnd login
```

You'll be prompted to enter your API key (available from your user profile).

## Commands

### Authentication

```bash
stnd login          # Authenticate with API key
stnd whoami         # Check current user
```

### Note Management

```bash
stnd note send "Your note content"    # Create a new note
stnd note read                        # Read your latest note
stnd note search "keyword"            # Search notes
stnd note random                      # Get a random note
stnd note edit <id> "New content"     # Edit a note
stnd note delete <id>                 # Delete a note
```

## API Compatibility

The CLI is compatible with the Standard Garden API worker and uses:

- UUID-based API key authentication
- RESTful endpoints for note management
- Full-text search capabilities
- User isolation and permissions

## Publishing

To publish a new version to npm:

```bash
# Update version in package.json
npm version patch  # or minor/major

# Publish to npm
npm publish
```

Make sure you have:

- NPM account with publishing rights
- Proper authentication (`npm login`)
- Updated version number

## Development

The CLI connects to the API worker at `http://localhost:8090` by default. Make sure the API worker is running:

```bash
cd apps/api
npm run dev
```


## What's next — open

- [ ] Revoir le CLI de bootstrap (self-hosted garden).
