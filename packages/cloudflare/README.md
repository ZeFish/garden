---
title: "@stnd/cloudflare"
status: paused
maturity: seed
type: package
tags:
  - package
  - stnd
---

# @stnd/cloudflare

Edge-first deployment utilities and integrations for Cloudflare.

## Overview

`@stnd/cloudflare` provides the infrastructure for deploying and running Standard applications on the Cloudflare edge. It includes an Astro integration for orchestrating Cloudflare-specific features like image optimization, KV bindings, and Pages Functions.

## Features

- **Image Optimization**: Automatic integration with Cloudflare Images for high-performance delivery.
- **Pages Functions Orchestration**: Simplifies the management of serverless functions on Cloudflare Pages.
- **KV Store Integration**: Easy access to Cloudflare KV for session management and caching.
- **D1 & R2 Ready**: Foundational support for Cloudflare's SQL database and object storage.

## Astro Integration

Add it to your `astro.config.mjs`:

```javascript
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";
import standard from "@stnd/core";
import stndCloudflare from "@stnd/cloudflare";

export default defineConfig({
  adapter: cloudflare(),
  integrations: [
    standard(),
    stndCloudflare({
      imageOptimization: true,
      kvBindings: ["SESSION"]
    })
  ]
});
```

## Manual Usage

You can also use the utilities directly within your Pages Functions:

```javascript
import { cfImage } from "@stnd/cloudflare";

export async function onRequest({ request }) {
  const optimizedUrl = cfImage("/my-image.jpg", { width: 800 });
  // ...
}
```


## What's next — open

- [ ] Retirer `@stnd/cloudflare` après audit (legacy).
