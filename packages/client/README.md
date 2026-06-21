---
title: "@stnd/client"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/client

Client-side utilities and enhancements for Standard applications.

## Overview

`@stnd/client` is a collection of browser-specific utilities designed to improve interactivity, accessibility, and performance. These utilities are lightweight and framework-agnostic, though they integrate perfectly with Astro and Svelte.

## Key Modules

### Keyboard Shortcuts (`/keyboard`)
Unified management for keyboard shortcuts.
- `registerShortcut(combo, callback)`
- `unregisterShortcut(combo)`

### Touch Gestures (`/gestures`)
Utilities for detecting and handling complex touch interactions.
- `onSwipe(element, callback)`
- `onPinch(element, callback)`

### Clipboard (`/copy-to-clipboard`)
Secure and robust copying to the system clipboard.
- `copyToClipboard(text)`

### Deep Linking (`/deep-link`)
Generate and manage URLs with text fragments for precise linking.
- `generateTextFragmentUrl(selector, text)`

### E-Ink Detection (`/eink`)
Detects if the page is being viewed on an E-Ink display and optimizes the UI accordingly.
- `initEInk()`: Automatically switches to e-ink mode if detected.

### UI State (`/stores`)
Lightweight state management using [nanostores](https://github.com/nanostores/nanostores).
- `toastStore`: Manage toast notifications.
- `themeStore`: Sync and manage UI themes.

## Usage

```javascript
import { copyToClipboard } from "@stnd/client/copy-to-clipboard";

const button = document.querySelector("#copy-btn");
button.addEventListener("click", () => {
  copyToClipboard("Hello from Standard!");
});
```
