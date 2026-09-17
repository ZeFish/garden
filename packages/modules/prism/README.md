---
title: "@stnd/modules/prism"
type: package
publish: true
visibility: public
tags:
  - package
  - stnd
garden-url: https://standard.garden/@francis/readme
permalink: readme
garden-short: https://stnd.gd/wAgx4e
created: 2026-09-06T00:41:06.667Z
modified: 2026-09-16T17:28:25.903Z
---

# Prism Syntax Highlighting Module

This module loads Prism.js and Prism.css from CDN and ensures syntax highlighting is applied to all code blocks on initial load and after every Astro navigation ("astro:after-swap").

## Usage

- Register this module in your app's module manifest.
- All code blocks with appropriate language classes will be highlighted automatically.

## CDN Versions

- Prism.js v1.29.0
- Prism.css v1.29.0
