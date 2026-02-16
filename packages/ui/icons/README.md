# @stnd/ui — Icon System

One API, every icon, zero config.

## Usage

### In `.astro` files — Zero JavaScript

```astro
---
import Icon from "@stnd/ui/Icon.astro";
---

<!-- Any Iconify prefix:name — no library declarations needed -->
<Icon icon="ph:house" />
<Icon icon="lucide:search" />
<Icon icon="mdi:account" />
<Icon icon="tabler:heart" />

<!-- Short tokens (see tokens.js) -->
<Icon icon="search" />
<Icon icon="settings" />
<Icon icon="plant" />

<!-- Custom sizing -->
<Icon icon="ph:globe" width="2em" height="2em" />
```

SVGs are resolved **at build time** and inlined directly into the HTML.
No JavaScript shipped. No hydration. Instant first paint.

### In `.svelte` files — Runtime (Iconify API)

```svelte
<script>
  import Icon from "@stnd/ui/Icon.svelte";
</script>

<!-- Same API, same tokens -->
<Icon icon="ph:house" />
<Icon icon="lucide:search" />
<Icon icon="search" />
```

Uses `@iconify/svelte` under the hood. Icons are fetched from the
Iconify API at runtime — required because Svelte islands hydrate
on the client.

## How It Works

```
 You write            normalize()              resolve
─────────────────────────────────────────────────────────────
 "search"        → "ph:magnifying-glass"  → <svg>…</svg>
 "ph:house"      → "ph:house"             → <svg>…</svg>
 "lucide:search" → "lucide:search"        → <svg>…</svg>
```

### Resolution order (Astro only)

1. **Installed package** — if `@iconify-json/{prefix}` is in your
   dependencies, the icon is resolved instantly from disk. No network.
2. **Iconify API** — if the package isn't installed, the icon is
   fetched from `api.iconify.design` at build time. Works with any
   of the 150+ icon sets. No config needed.

Svelte always uses the Iconify client-side API (no choice there).

## Mix and Match

Use icons from **any library** in the same template. No declarations,
no config files, no icon set registration. Just use the prefix:

| Prefix      | Library                | Example              |
|:------------|:-----------------------|:---------------------|
| `ph`        | Phosphor               | `ph:plant`           |
| `lucide`    | Lucide                 | `lucide:search`      |
| `mdi`       | Material Design Icons  | `mdi:account`        |
| `tabler`    | Tabler Icons           | `tabler:heart`       |
| `heroicons` | Heroicons              | `heroicons:home`     |
| `ri`        | Remix Icon             | `ri:github-fill`     |
| `bx`        | BoxIcons               | `bx:bxs-star`       |
| `iconoir`   | Iconoir                | `iconoir:community`  |

Browse all 200,000+ icons at https://icon-sets.iconify.design

## Short Tokens

For commonly used icons, write the short name instead of the full
`prefix:name`. Tokens are defined in `icons/tokens.js`.

| Token      | Resolves to              |
|:-----------|:-------------------------|
| `search`   | `ph:magnifying-glass`    |
| `close`    | `ph:x`                  |
| `menu`     | `ph:list`               |
| `home`     | `ph:house`              |
| `settings` | `ph:sliders`            |
| `save`     | `ph:floppy-disk`        |
| `edit`     | `ph:pencil-simple`      |
| `trash`    | `ph:trash`              |
| `share`    | `ph:share-network`      |
| `plant`    | `ph:plant`              |
| `warning`  | `ph:warning`            |
| `success`  | `ph:check-circle`       |
| `loading`  | `ph:spinner`            |
| `user`     | `ph:user`               |

See `icons/tokens.js` for the full list. Add your own tokens there.

## Faster Builds (Optional)

Install icon set packages for offline resolution — no API calls:

```sh
pnpm add @iconify-json/ph          # Phosphor (our default)
pnpm add @iconify-json/lucide      # Lucide
pnpm add @iconify-json/mdi         # Material Design Icons
```

This is optional. Without them, icons are fetched from the Iconify
API at build time. With them, resolution is instant and offline.

## Architecture

```
packages/ui/
├── Icon.astro                  # Astro component (zero-JS, SSR)
├── Icon.svelte                 # Svelte component (runtime, client)
└── icons/
    ├── tokens.js               # Short name → prefix:name map
    ├── normalize.js            # Token resolution (shared)
    ├── resolve.server.js       # Build-time SVG resolution (Astro only)
    └── README.md               # You are here
```

### Rules

- **`.astro` files** → always use `Icon.astro` (zero JS)
- **`.svelte` files** → always use `Icon.svelte` (runtime)
- **Token map** is shared — edit `tokens.js` once, both renderers use it
- **Never import `astro-icon`** — this system replaces it
- **Never duplicate** Icon.svelte into app modules — import from `@stnd/ui`

### Importing the normalize function directly

If you need to resolve tokens in your own code:

```js
import { normalizeIcon } from "@stnd/ui/icons/normalize";

normalizeIcon("search");         // → "ph:magnifying-glass"
normalizeIcon("ph:house");       // → "ph:house"
normalizeIcon("lucide:search");  // → "lucide:search"
```
