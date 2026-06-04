# @stnd/fonts

Self-hosted, high-quality open-source typefaces for the Standard Ecosystem.

## Overview

`@stnd/fonts` provides a curated collection of typefaces packaged as Standard modules. This allows for easy self-hosting of fonts, ensuring privacy, performance, and consistent rendering across different environments.

## Features

- **Self-Hosted**: No external requests to font CDNs.
- **Module-Based**: Each font is a module that can be loaded individually via the `@stnd/core` integration.
- **Optimized**: Includes variable fonts and optimized web formats (WOFF2).
- **Curated**: A selection of high-quality fonts covering various styles: Sans, Serif, Monospace, and Display.

## Available Fonts

Includes over fifty curated typefaces, such as:
- **Sans**: Inter, Instrument Sans, Avenir Next, Helvetica Now, Sohne.
- **Serif**: Source Serif 4, Instrument Serif, EB Garamond, Tiempos Headline.
- **Monospace**: IBM Plex Mono, Berkeley Mono, JetBrains Mono, MonoLisa.
- **Display**: Kalice, CalSans, Avant Garde Pro, Bauhaus Pro.

## Usage

In your `astro.config.mjs`:

```javascript
import { defineConfig } from "astro/config";
import standard from "@stnd/core";

export default defineConfig({
  integrations: [
    standard({
      moduleLoad: [
        "@stnd/fonts/instrument-serif",
        "@stnd/fonts/ibm-plex"
      ]
    })
  ]
});
```

*Note: `@stnd/fonts/inter` is included in the default "Gold Standard" modules.*
