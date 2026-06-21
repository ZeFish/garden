---
title: "@stnd/loader"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/loader

Content ingestion loaders for the Standard Ecosystem.

## Overview

`@stnd/loader` provides specialized loaders for importing content from various sources into the Standard Ecosystem. It currently supports importing from local Obsidian-style vaults and from Notion databases.

## Key Loaders

### Vault Loader (`/vault`)
Loads content from a local directory containing Markdown files with frontmatter and cross-links (wikilinks).
- **Features**: Frontmatter parsing, wikilink resolution, image processing, and full-text indexing support.

### Notion Loader (`/notion`)
Synchronizes content from Notion databases into the Standard Ecosystem.
- **Features**: Recursive block fetching, property mapping, image downloading, and automatic page organization.

## Usage

Loaders are typically used within a content synchronization script or a Standard `ingest` pipeline.

```typescript
import { VaultLoader } from "@stnd/loader/vault";

const loader = new VaultLoader({
  path: "./my-vault",
  // options
});

const pages = await loader.load();
```

## Features

- **Schema-Aware**: Automatically maps source data to the Standard content schema.
- **Incremental**: Designed to support incremental updates to minimize network and disk I/O.
- **Extensible**: Easily add new loaders for other data sources.


## What's next — open

- [ ] Supporter d'autres sources que Notion.
