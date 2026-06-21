---
title: "@stnd/views"
status: active
maturity: sprout
type: package
tags:
  - package
  - stnd
---

# @stnd/views

Shared UI views and application-level components for the Standard Ecosystem.

## Overview

`@stnd/views` provides full-screen or modular UI views built with Svelte 5. These views are designed to be used as parts of larger applications, such as within the `@stnd/launcher` command palette or as dedicated pages.

## Available Views

### Navigator View (`NavigatorView.svelte`)
A file-explorer-style view for navigating and managing hierarchical content.
- **Features**: Breadcrumb navigation, file list, preview support, and search integration.

### Settings View (`SettingsView.svelte`)
A comprehensive settings management interface.
- **Features**: Tabbed organization, form validation, real-time preview of theme changes, and secure credential handling.

## Usage

```svelte
<script>
  import { NavigatorView } from "@stnd/views";
</script>

<div class="my-app">
  <NavigatorView baseDir="/documents" />
</div>
```

## Integration
These views are optimized for use within the **Standard Launcher** system, but can also be used as standalone components in any Svelte 5 application.


## What's next — open

- [ ] Peut-être fusionner dans `@stnd/launcher`.
