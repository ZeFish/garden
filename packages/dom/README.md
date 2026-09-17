---
title: "@stnd/dom"
aliases: []
created: 2026-07-05 07:39
modified: 2026-09-16T17:28:51.780Z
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

# @[stnd](../README)/dom

Lightweight DOM manipulation and extraction utilities.

## ELI5

Once content is rendered to an HTML string (by `@stnd/press`, usually), these are the scissors: pull out all the images to lazy-load them, grab the headings to build a table of contents, split the content in two at the first occurrence of a given tag (`partition`). It works the same whether that HTML lives in a Cloudflare Worker or a browser tab — no Node-only APIs.

**Use it:**

```javascript
import { extractHeadings } from "@stnd/dom";
const headings = extractHeadings(html, [1, 2]); // table of contents data
```

## Overview

`@stnd/dom` provides a set of utilities for processing HTML strings and DOM elements. These are designed to be used both on the server (using [linkedom](https://github.com/WebReflection/linkedom)) and in the browser.

## Key Exports

- `transformImages(html, callback)`: Transform all `<img />` src attributes.
- `enhanceImages(html, callback)`: Add `srcset` and `sizes` to images.
- `extractImages(html)`: Get a list of all images and their attributes.
- `extractHeadings(html, levels)`: Extract heading data for TOCs.
- `extractElements(html, tag)`: Extract all elements matching a tag name.
- `removeElements(html, pattern)`: Remove elements based on tag names or selectors.
- `partition(html, tag)`: Split HTML content at the first occurrence of a tag.

## Usage

```javascript
import { extractHeadings } from "@stnd/dom";

const html = "<h1>Title</h1><p>Text</p><h2>Subtitle</h2>";
const headings = extractHeadings(html, [1, 2]);

// headings = [{ level: 1, text: "Title", id: "title" }, { level: 2, text: "Subtitle", id: "subtitle" }]
```

## Features

- **Edge-Ready**: No dependencies on heavy Node.js built-ins.
- **Fast**: Minimal overhead for processing large HTML blocks.
- **Isomorphic**: Works identically in Node.js, Workers, and Browser.

## Notes / Observations

*(jot down anything noticed here — quirks, gotchas, ideas)*

## Todo

- [ ] Nothing tracked yet. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
