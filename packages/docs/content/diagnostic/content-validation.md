---
title: Content Validation Error
aliases: []
created: 2026-06-20 14:03
modified: 2026-08-10T12:14:22.036Z
mode: read
permalink: diagnostic/content-validation
publish: true
tags:
  - manual
theme:
type: note
visibility: public
garden-url: https://francisfontaine.com/5-reference/content-validation
garden-short: https://stnd.gd/GUF5dZ
---

# Content Validation Error

> **Error:** `Invalid module manifest format` or `Invalid note frontmatter`

## The Problem

A file (either a module manifest or a markdown note) does not conform to the expected schema.

## The Why

We use [Zod](https://zod.dev/) to enforce structure. This prevents *“silent failures”* where a typo in a configuration key would otherwise lead to unpredictable behavior at runtime.

## The Solution

1. **Read the Error:** The terminal output will specify exactly which field is invalid and why (e.g., `expected array, received string`).
2. **Consult the Schema:**
    - For modules: Check `packages/core/src/loader.js` for the `ModuleManifestSchema`.
    - For notes: Check your app's content config (e.g. `modules/core/content.ts`) for your `VaultEntrySchema`.
3. **Fix the File:** Correct the type or structure of the field indicated in the error log.
