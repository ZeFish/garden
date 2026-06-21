---
title: "@stnd/art"
status: active
maturity: seed
type: package
tags:
  - package
  - stnd
---

# @stnd/art

Generative identity-aware art components for the Standard Ecosystem.

## Overview

`@stnd/art` provides a set of UI components that use generative art to create unique visual identities for users or entities. By using a seed (like a username), every component can share a consistent visual language.

## Components (Svelte 5)

- `IdentityProvider.svelte`: Wraps other components to provide a shared identity context.
- `Avatar.svelte`: Seed-based generative avatars.
- `ArtButton.svelte`: Buttons with generative backgrounds.
- `ArtInput.svelte`: Input fields with generative accents.
- `ArtTextarea.svelte`: Text areas with generative borders.
- `GenerativeArt.svelte`: A raw component for rendering generative patterns (blobs, waves, geo, field).

## Usage

```svelte
<script>
  import { IdentityProvider, Avatar, ArtButton } from "@stnd/art";
</script>

<IdentityProvider username="alice">
  <Avatar size="4rem" />
  <ArtButton field="save">Save Changes</ArtButton>
</IdentityProvider>
```

## Features

- **Seed-Based**: Consistent visuals derived from unique strings.
- **Svelte 5 Runes**: Built with the latest Svelte reactive primitives.
- **Multiple Variants**: Choose from different generative styles like "blobs", "waves", or "geometric".
