---
title: "Core API Reference"
aliases: []
created: 2026-06-20 14:03
modified: 2026-09-14 18:43
description: "Reference for the Standard Garden API"
mode: read
permalink: "reference/api"
audience: "power"
publish: true
tags: []
theme: 
type: note
visibility: public
order: 40
---

# Core API Reference

The Standard Garden API lets external clients — the Obsidian plugin, the CLI, your own scripts — publish and manage notes in your garden.

## Authentication

All endpoints require an API key, sent as a header:

```yml
x-api-key: sg_...
```

Get your key via the `::api` command in the Command Palette (sign in first). The same view lets you **rotate** the key and copy it. Keys are stored hashed (SHA-256) — the plaintext is only shown at generation, so copy it then.

## Endpoints

### `GET /api/me`

Verify a key and identify its owner. Used by clients to confirm the connection.

**Response:**

```json
{ "username": "jean", "id": "..." }
```

### `GET /api/publish`

List your notes. `?includeContent=true` adds each note's text. `?includeDeleted=true` adds `deleted: [{ "slug", "nano_id", "deleted_at" }]`, the notes you deleted that are still kept, so a client can tell a deletion from a note never published. Each note has `slug`, `title`, `hash`, `updated_at`, `created_at`, `nano_id` and `frontmatter` (the keys the garden owns: `garden-url`, `garden-short`).

### `PUT /api/publish/:slug`

Create or update a note. The slug is the identifier — publishing twice to the same slug updates the note (idempotent, perfect for one-way sync from Obsidian).

**Body:**

```json
{ "content": "# My Note\n\nMarkdown content…", "title": "My Note" }
```

**Response:** `201` (created) or `200` (updated)

```json
{ "success": true, "url": "/@jean/my-note", "slug": "my-note", "nano_id": "..." }
```

Send `base_hash` (the `hash` you last saw) to be refused with `409` (`code: stale`) if the note changed since, and `force: true` to overwrite anyway.

**Rate limit:** 60 requests/minute — roomy enough to sync a large vault.

### `DELETE /api/publish/:slug`

Unpublish a note. The note is hidden at once and **kept for 30 days** with its attachments; the nightly compost then destroys it for good. Writing it again before that (a `PUT` at the same short link, or at the same address) brings it back. A moderator's removal is not kept.

**Response:** `{ "success": true, "slug": "my-note" }`

### `POST /api/publish/attachment`

Upload an image before publishing the note that embeds it.

**Format:** `multipart/form-data` with fields `file` (the image) and `slug` (the note it belongs to).
**Limits:** images only (png, jpeg, gif, webp, svg, avif) · **200 MB max per file** · 30 requests/minute.

**Response:**

```json
{ "url": "/cdn/…", "filename": "uuid.png" }
```

### `POST /api/ai/theme`

Generate design tokens for a note — the AI reads the content (and an optional style instruction) and returns frontmatter tokens (colors, fonts, rhythm). This is what powers the *“Generate”* button in the Obsidian plugin’s panel.

**Body:**

```json
{ "instruction": "warm autumn palette", "noteContent": "…", "currentTokens": {} }
```

**Response:** `{ "tokens": { "color-light-accent": "#…", "font-header": "…" } }`

**Rate limit:** 10 requests/minute (each call costs real AI tokens).

## Garden MCP & `llms.txt` (Read-Only AI Access)

Every public Standard Garden automatically exposes a read-only Model Context Protocol (MCP) Streamable HTTP endpoint and an `llms.txt` discovery index — no API key required for public notes, and private or password-protected notes are strictly excluded:

- `https://standard.garden/@<username>/mcp` and `https://standard.garden/@<username>/llms.txt` — hosted gardens
- `https://<yourdomain>/mcp` and `https://<yourdomain>/llms.txt` — verified custom domains
- `https://standard.garden/mcp` and `https://standard.garden/llms.txt` — official Standard Garden Guide docs

Available read-only MCP tools (`POST` JSON-RPC 2.0):

- `list_notes` — list public live notes (optional `tag` and `limit`)
- `search_notes` — keyword search across title, description, tags, slug, and content
- `read_note` — read a public note's Markdown and frontmatter metadata by `slug`
- `list_links` — inspect incoming backlinks and outgoing links for a public note

## Errors

All endpoints return JSON errors with meaningful status codes: `401` (missing/invalid key), `400` (bad input), `413` (file too large), `429` (rate limited — check the `Retry-After` header), `503` (service not configured).

---

## See Also

- [Customization Reference](/guide/style/frontmatter) — frontmatter, tokens, themes
- [CLI Reference](/guide/reference/cli) — command-line publishing
- [The Obsidian Protocol](/guide/publish/obsidian) — the recommended client
