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
theme: kernel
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

#### Configuration (`src/content.config.ts`)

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

Entries are in Astro's content store; read them with `getCollection("articles")` (or whatever you named the collection) from any route, including routes added with `injectRoute()`. Until 0.3.0 the package also exported a `vault` singleton for injected routes under `astro dev` on Astro 6.x; it was removed on 2026-10-07 once the bug stopped reproducing (root README, "Retired workarounds").

---

### 2. Notion Loader (`@stnd/loader-notion`)

Synchronizes content from Notion databases into the Standard Ecosystem.

#### Configuration (`src/content.config.ts`)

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

- **Reciprocal symlinks are deduped by real path.** A vault folder that symlinks back into a directory containing the vault itself (e.g. this repo's own `vault/Atelier -> ~/Documents/Atelier` alongside `~/Documents/Atelier/Utopie -> this repo` — an intentional "codebase opens as a vault too" pattern) turns `glob({ follow: true })` into a cycle: the same real file gets enumerated repeatedly at increasing nesting depth. The loader now resolves each globbed path with `fs.realpath` and skips repeats, so every physical note loads exactly once regardless of how many symlinked routes reach it.
- **`publish:` accepts `true` or a date** (matching the repo-wide publish convention used elsewhere, e.g. the D1-backed Garden notes): `publish: true` or any parseable `publish: <date>` loads the note; `false`/absent/unparseable skips it. A future date still loads (no scheduled-publish gate at this layer) — a consumer wanting to hide not-yet-due content filters `vault.entries` itself, as `apps/stnd.gd/modules/rss/` does for its RSS feed.

## Todo

- [ ] **Evaluate `experimental.collectionStorage: 'chunked'`** for the vault collection — Astro 7.1.6 added a chunk-size option, and `@astrojs/cloudflare` 14.1.7 fixed chunked-collection loading on the adapter. Only worth it if the vault store is actually large enough to justify it; measure the serialized store first rather than adopting on principle. Note this is unrelated to the dev-mode `getCollection` workaround (root README #1), which chunking does not address. [priority:: 2] [token_scale:: 3] [created:: 2026-08-07] [area:: framework]
