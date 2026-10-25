---
title: "@stnd/layout"
aliases: []
created: 2026-07-05 07:43
modified: 2026-09-16T17:28:37.447Z
last_audited: 2026-07-14
audit_interval_days: 90
next_audit: 2026-10-12
audit_priority: 3
maturity: tree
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

# @[stnd](../README)/layout

Definitive root layouts and base components for Standard websites.

---

## ELI5

The `<html>` wrapper every Standard page shares: the `<head>` metadata, the header/footer, the *“restore theme before paint”* script. Most pages just want `Base.astro`; `Encrypted.astro` is the special case for a password-gated page.

```astro
---
import Base from "@stnd/layout/Base";
---
<Base title="My Page"><h1>Hello</h1></Base>
```

---

> [!warning] Security Caveat: `Encrypted.astro`
> `Encrypted.astro` is a **casual visitor gate**, not cryptographic access control:
> - The password check uses a SHA-256-derived XOR keystream where both the ciphertext and decryption script ship to the browser.
> - Predictable HTML headers (`<!DOCTYPE html>`) make known-plaintext recovery straightforward.
> - Use it to keep casual visitors out; rely on server-side authentication (`@stnd/account`) when protecting sensitive data.

## Overview

`@stnd/layout` provides the foundational structure for all websites in the Standard ecosystem. It handles essential infrastructure such as meta tags, SEO, favicons, headers, footers, and system-wide initializations.

## Key Layouts

### Base Layout (`Base.astro`)
The primary layout for most pages. It includes:
- HTML structure with theme support.
- Meta tags for SEO and Open Graph.
- Site-wide Header and Footer slots.
- Global styling injection.
- System initializers (`StndInit.astro`).

### Window Layout (`Window.astro`)
Desktop and macOS-style application window layout. It includes:
- Native window controls (close, minimize, zoom traffic lights).
- Concentric floating sidebar panel (`.panel.sidebar`).
- Collapsible sidebar toggle button with mobile drawer support.
- Full viewport canvas workspace (`<main class="canvas">`).

### Encrypted Layout (`Encrypted.astro`)
A specialized layout for password-protected content. It uses client-side encryption to ensure privacy while maintaining a consistent design.

## Components & Primitives

- `Panel.astro`: Universal floating surface and application navigation panel (`.panel`) supporting 4 anchor positions (`left`, `right`, `top-center`, `bottom-center`) and collapse modes (`icon`, `rail`, `handle`, `none`) with non-shifting peek on hover and persistent pin docking (`[`).
- `Meta.astro`: Manages all `<head>` metadata, including social sharing images and Favicons.
- `StndInit.astro`: Handles client-side system setup, such as theme restoration and e-ink detection, and keeps the filled part of every `input[type=range]` following its thumb.

## Usage

In your Astro page:

```astro
---
import Base from "@stnd/layout/Base";
---
<Base title="My Page" description="A well-made page.">
  <h1>Hello Standard!</h1>
</Base>
```

## Configuration
Layouts inherit site-wide settings from the `config.nav` and `config.title` defined in your module manifests or `astro.config.mjs`.

## Notes / Observations

- `Encrypted.astro`‘s SHA-256+XOR scheme is identical to the archived
  `encrypted.njk` above — it wasn’t rewritten during the Astro port, weakness   and all.

## Todo

- [ ] **Decide `Encrypted.astro`’s real threat model** — if it’s ever meant to [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
      gate something that actually matters (not just “keep casual visitors       out”), the XOR keystream needs replacing with real crypto (e.g. a       server-verified password, or AES-GCM with a per-page random IV) —       known-plaintext against predictable HTML headers breaks the current       scheme. If *“casual gate”* is genuinely the whole intent, just say so in       the docs instead of *“ensure privacy”*.
