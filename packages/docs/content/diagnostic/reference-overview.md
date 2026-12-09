---
title: Diagnostic Overview
order: 0
aliases: []
created: 2026-06-24 16:12
modified: 2026-08-10T12:15:13.709Z
description: Index and guide to technical codes and fatal errors.
mode: read
permalink: diagnostic/overview
publish: true
tags:
  - manual
theme:
type: note
visibility: public
garden-url: https://francisfontaine.com/5-reference/overview
garden-short: https://stnd.gd/gWWZ0o
---

# Diagnostic Overview

> This section indexes all fatal error codes, system validation checks, and diagnostic protocols built into the Standard framework.

---

## The Principle of Documented Errors

One of the core [laws of Standard](/manual/philosophy/engineering-philosophy) dictates that **every critical system error must be self-documented**.

When a compiler, a content-validation script, or the vault loader encounters a blocking anomaly, it does not simply output an opaque stack trace. Instead, it throws an exception containing:
1. A unique diagnostic code.
2. A direct hyperlink to the corresponding documentation page on [stnd.build](https://stnd.build).

This allows the developer or editor to instantly understand the cause of the failure and follow the documented resolution procedure.

---

## Classification of System Diagnostics

Diagnostics are grouped into several quality-control categories:

### 1. Vault Integrity
* [Critical Failure: Vault Empty](/manual/diagnostic/vault-empty): Thrown when the Obsidian data vault is missing or empty.
* [Content Validation Error](/manual/diagnostic/content-validation): Validation failures on frontmatter metadata or required Markdown syntax.

### 2. Graph & Link Integrity
* [Broken Link Detected](/manual/diagnostic/broken-link): Detection of dead or orphaned links between files in the vault.
* [Actions 404 Not Found](/manual/diagnostic/actions-404): Failures to resolve dynamic routes or action handlers.

### 3. Module Resolution
* [Module Load Failure](/manual/diagnostic/module-load-failure): Failed imports of vertical-slice modules.
* [Duplicate Module ID Detected](/manual/diagnostic/module-duplicate-id): Constraint on module ID uniqueness.
* [Circular Dependency Detected](/manual/diagnostic/module-dependency-circular) and [Unresolved Module Dependency](/manual/diagnostic/module-dependency-unresolved): Validation checks on the module dependency graph — see also [Module Dependency Resolution](/manual/diagnostic/dependency-resolution) for how the graph and load order are built.
* [Cross-Module Import Violation](/manual/diagnostic/cross-module-import) and [Foundation Imports a Feature Module](/manual/diagnostic/foundation-imports-feature): Law #4 — features never import each other, and the core never imports a feature; use a hook zone instead.
* [Cross-Module Call](/manual/diagnostic/cross-module-call): Law #4 without the `import` — calling a sibling's Astro action or fetching its API route.
* [Core is not a module](/manual/diagnostic/core-is-not-a-module): Infraction of vertical-slice rules (prohibiting treating the core as a standard module).
* [Hook Entry Has No Path](/manual/diagnostic/hook-entry-no-path): a `hooks:` entry that names no file (often `entrypoint:` instead of `action:`).
* [Hook Kind Mismatch](/manual/diagnostic/hook-kind-mismatch) and [Hook Server Flag Ignored](/manual/diagnostic/hook-server-flag-ignored): Consistency checks on the `hooks:` manifest key (logic hooks vs. UI/action zones).

### 4. Keys & Hotkeys (Launcher & Bindings)
* [Duplicate Keyboard Shortcut](/manual/diagnostic/duplicate-shortcut) and [Launcher Trigger Collision Detected](/manual/diagnostic/launcher-trigger-collision): Conflicts between global hotkeys or launcher trigger sequences.

### 5. Media Pipeline
* [press.images — incomplete config](/manual/diagnostic/press-images-incomplete): Incomplete or missing media outputs detected during processing.

### 6. Standard APIs & Clients
* [CLI Reference](/manual/system/cli-reference): Developer framework CLI options.
* Garden-specific references live in the Garden guide, not here: the [HTTP API](https://standard.garden/guide/reference/api), the [client CLI](https://standard.garden/guide/reference/cli), [deep linking](https://standard.garden/guide/reference/deep-linking), and the Obsidian plugin's [design tokens](https://standard.garden/guide/style/themes) and [CSS hooks](https://standard.garden/guide/style/css-hooks).
