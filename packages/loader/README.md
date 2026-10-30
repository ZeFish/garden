---
title: "@stnd/loader"
aliases: []
created: 2026-07-05 07:44
modified: 2026-09-16T17:28:31.692Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: sprout
mode: read
publish: true
status: active
tags:
  - package
  - stnd
theme: maker
type: package
visibility: public
garden-url: https://standard.garden/@francis/readme
garden-short: https://stnd.gd/wAgx4e
permalink: readme
---

# @[stnd](../README)/loader

## Overview

Content ingestion loaders for the Standard Ecosystem, built as custom Astro Content Collection Loaders.

## ELI5

This is how an Astro site’s content collections point at something that isn’t a local `src/content/` folder — an Obsidian vault (with wikilinks and frontmatter) or a Notion database. Define the collection once with the right loader, then use `getCollection()` like any normal Astro content collection.

## Usage

**Use it (vault):**

```typescript
import { defineCollection } from "astro:content";
import { vaultLoader } from "@stnd/loader-vault";
export const collections = {
  vault: defineCollection({ loader: vaultLoader({ path: "../../vault/Atelier" }) }),
};
```

## Loaders

### 1. Vault Loader (`@stnd/loader-vault`)

Loads content from a local directory containing Markdown files with Obsidian-style frontmatter, wikilinks (`[[link]]`), and media files.

#### Vault Configuration (`src/content.config.ts`)

```typescript
import { defineCollection } from "astro:content";
import { vaultLoader } from "@stnd/loader-vault";

const vault = defineCollection({
  loader: vaultLoader({
    path: "../../vault/Atelier", // path to the local Obsidian vault
    flattenDirectories: false,   // preserve directory structure in IDs
    ignore: [".obsidian", ".trash", ".agent"], // directories to ignore
  }),
});

export const collections = { vault };
```

#### Reading entries

Entries are stored in Astro's content layer; query them with `getCollection("articles")` (or your collection name) from any route, including routes registered via `injectRoute()`.

#### Loader Behavior & Edge Cases

- **Reciprocal symlink deduplication**: Vault directories that symlink back into a parent directory containing the vault itself are resolved via `fs.realpath` before indexing. Every physical Markdown note is loaded once regardless of cyclic symlink paths.
- **Flexible `publish` frontmatter**: Accepts `publish: true` or any parseable `publish: <date>` (matching the D1-backed Garden convention). Notes with `false`, missing, or unparseable `publish` values are skipped. Future dates still load into the collection so consumers (such as RSS feeds) can filter scheduled entries at query time.

---

### 2. Notion Loader (`@stnd/loader-notion`)

Synchronizes content from Notion databases into the Standard Ecosystem.

#### Notion Configuration (`src/content.config.ts`)

```typescript
import { defineCollection } from "astro:content";
import { notionLoader } from "@stnd/loader-notion";

const notion = defineCollection({
  loader: notionLoader({
    auth: import.meta.env.NOTION_API_KEY,
    databaseId: import.meta.env.NOTION_DATABASE_ID,
  }),
});

export const collections = { notion };
```

## Notes / Observations

*(jot down anything noticed here — quirks, gotchas, ideas)*

## Todo

- [ ] **Evaluate `experimental.collectionStorage: 'chunked'`** for the vault collection — Astro 7.1.6 added a chunk-size option, and `@astrojs/cloudflare` 14.1.7 fixed chunked-collection loading on the adapter. Only worth it if the vault store is actually large enough to justify it; measure the serialized store first rather than adopting on principle. Note this is unrelated to the dev-mode `getCollection` workaround (root README #1), which chunking does not address. [priority:: 2] [token_scale:: 3] [created:: 2026-08-07] [area:: framework]
