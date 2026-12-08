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

### AppShell & AppSidebar (`AppShell.astro`, `AppSidebar.astro`)
Turnkey web-application / PWA shell layout wrapping `Base.astro` (`hideLayout={true}`) with safe-area `.app-shell` / `.app-viewport`, touch-friendly defaults (`@stnd/styles`), iOS `format-detection` opt-out, and a collapsible left `AppSidebar` reading `config.nav` (desktop icon rail, mobile drawer + scrim, `ClientRouter` swap persistence, and built-in `@stnd/ui/color-mode.js` appearance toggle). Pair with `standard({ manifest: { ... } })` in `astro.config.mjs` to make any Standard site an installable PWA.

### Window Layout (`Window.astro`)
Desktop and macOS-style application window layout. It includes:
- Native window controls (close, minimize, zoom traffic lights).
- Concentric floating sidebar panel (`.panel.sidebar`).
- Collapsible sidebar toggle button with mobile drawer support.
- Full viewport canvas workspace (`<main class="canvas">`).

### Encrypted Layout (`Encrypted.astro`)
A specialized layout for password-protected content. It uses client-side encryption to ensure privacy while maintaining a consistent design.

## Components & Primitives

- `Panel.astro`: a sidebar or a dock (`.panel`). See [The panel](#the-panel) below.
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

## The panel

A sidebar, in three parts that can be taken apart:

| Part | File | What it is |
| --- | --- | --- |
| The surface | `@stnd/styles` (`.panel`, `.item`, `.panel-head`…) | What a floating pane looks like, and where it sits (`data-position`). Static; the Workshop and any app sidebar use it as is. |
| The behaviour | `panel.js` | Folding, peek under the pointer, the drawer on a small screen, the remembered choice, the shortcut, `ClientRouter`. Framework-free JS, used as `use:panel` or `createPanel(el)`. |
| The CSS of that behaviour | `panel.css` | Rail, icon, entry button, scrim, drawer, the dock's toolbar look, the `flow` layout. It answers `data-folded`, `data-peek`, `data-open`. |

**`Panel.svelte` is the panel**: the markup, `use:panel` and `panel.css` together. A Svelte host imports it and fills its slots with snippets (`brand`, `top`, `start`, `children`, `footer`, `end`, `service`). `Panel.astro` is its door for an Astro site: it reads the nav from the site config and the current path, passes the slots that are present, mounts the Svelte component as an island (`client:load`, so the links are in the HTML) and keeps the small script that folds a remembered panel before first paint.

A host that renders its own markup (an app's sidebar) takes the other two:

```js
import "@stnd/layout/panel.css";
import { panel } from "@stnd/layout/panel.js"; // <aside data-stnd-panel data-storage-key="app:nav" use:panel>
```

**Props** (the same on both; in Svelte the brand's accessible name is `brandLabel`, because `brand` is its slot). `position` (`left` | `right` | `top-center` | `bottom-center`), `collapse` (`icon` | `rail` | `none`), `layout` (`float` | `flow`), `labels` (`nav`, `open`, `expand`, `collapse`), `storageKey`, `shortcut`, `defaultFolded`, `foldBelow` (start folded under that screen width, px, when the person never chose), `trigger`, `items`, `width`. Slots: `brand`, `top`, `start`, default (the grouped rows), `footer`, `end`, `service`.

**What the markup must carry for `panel.js`.** `data-stnd-panel`, `data-storage-key`, `data-collapse`, `data-shortcut`; inside it a `[data-panel-toggle]`; elsewhere, optionally, `[data-panel-open="<key>"]` (the mobile entry) and `[data-panel-scrim="<key>"]`. It sets `data-folded`, `data-peek` and `data-open` on the panel.

**Layouts.** `float` (default) is a layer over the page: the page is pushed aside only while a left or right panel is pinned open on a wide screen. `flow` is a column of the page, for an app whose content sits beside it in a flex row (àVélo): sticky, its rail is a real column, and a peek widens it without moving the page. `flow` is left only, and a rail.

**Docks.** `top-center` and `bottom-center` are bars of icon buttons (`.item`, `aria-selected` marks the current one). They do not fold. The Studio page of stnd.build is one.

## Configuration
Layouts inherit site-wide settings from the `config.nav` and `config.title` defined in your module manifests or `astro.config.mjs`.

## Notes / Observations

- `Encrypted.astro`‘s SHA-256+XOR scheme is identical to the archived
  `encrypted.njk` above — it wasn’t rewritten during the Astro port, weakness   and all.

## Todo

- [ ] **Decide `Encrypted.astro`’s real threat model** — if it’s ever meant to [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: framework]
      gate something that actually matters (not just “keep casual visitors       out”), the XOR keystream needs replacing with real crypto (e.g. a       server-verified password, or AES-GCM with a per-page random IV) —       known-plaintext against predictable HTML headers breaks the current       scheme. If *“casual gate”* is genuinely the whole intent, just say so in       the docs instead of *“ensure privacy”*.
