---
title: "@stnd/layout"
status: active
maturity: tree
type: package
tags:
  - package
  - stnd
---

# @stnd/layout

Definitive root layouts and base components for Standard websites.

## Overview

`@stnd/layout` provides the foundational structure for all websites in the Standard ecosystem. It handles essential infrastructure such as meta tags, SEO, favicons, headers, footers, and system-wide initializations.

## Key Layouts

### Base Layout (`Base.astro`)
The primary layout for most pages. It includes:
- HTML structure with theme support.
- Meta tags for SEO and Open Graph.
- Site-wide Header and Footer.
- Global styling injection.
- System initializers (`StndInit.astro`).

### Encrypted Layout (`Encrypted.astro`)
A specialized layout for password-protected content. It uses client-side encryption to ensure privacy while maintaining a consistent design.

## Components

- `Header.astro`: A highly configurable header with support for branding, navigation, and custom actions.
- `Footer.astro`: A standard footer with links, copyright information, and slot-based extensions.
- `Meta.astro`: Manages all `<head>` metadata, including social sharing images and Favicons.
- `StndInit.astro`: Handles client-side system setup, such as theme restoration and e-ink detection.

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
