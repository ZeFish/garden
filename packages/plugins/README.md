Standard-Garden/apps/standard/plugins/README.md
# Standard Plugins

Standard is now a lean plugin loader. Each `*.plugin.js` exports a manifest the loader understands. This doc captures the schema and authoring guidance—no backward-compat shims.

## Manifest Schema

A plugin file must be named `index.plugin.js` and `export default { ... }` with this shape:

```javascript
// REQUIRED
id: string                // unique plugin id (e.g., "my-plugin")
name: string              // human-friendly label
description?: string      // human-friendly description

// Unified Hooks (Logic & Interface)
// ---------------------------------------------------------------------------
// Standard automatically routes hooks based on their file extension:
// - .js, .ts             -> LOGIC  (Listeners / Handlers)
// - .astro, .svelte, .md -> UI     (Components / Plugs)
//
// These can be a single string or an array of entries.
hooks?: {
  [hookName: string]: string | Array<string | HookEntry>
}

// Routes (Astro)
routes?: Array<{
  path: string          // URL pattern (e.g., "/robots.txt")
  entrypoint: string    // relative to plugin dir (e.g., "./route.js" or "./route.astro")
}>

// Styles
// - starts with "@" → imported as-is (package import)
// - else resolved relative to plugin dir and injected via injectScript("page-ssr")
styles?: string[]

// Scripts
// - starts with "@" → imported as-is
// - else resolved relative to plugin dir and injected on the client page
scripts?: string[]

// Head entries
// - string → imported like styles (SSR import)
// - { inline: string } → injected as inline head script
head?: Array<string | { inline: string }>

// Middleware
// - string → entrypoint, order defaults to 0
// - { entrypoint: string; order?: number }
middleware?: Array<string | { entrypoint: string; order?: number }>

// Astro integrations (passed through)
integrations?: Array<any>

// Actions (Astro Actions)
// - string → path to file exporting actions object(s)
actions?: string

// Content Collections
// - string → path to file exporting collections (e.g., "./content.ts")
content?: string

// Legacy Support (still functional)
extensions?: Record<string, any[]>
components?: Record<string, any[]>
```

### Unified Hooks Architecture

The `hooks` object is the "Unified Brain" of your plugin. It handles both system events and UI injection.

#### 1. Integration Hooks (Logic)
If the hook name starts with `astro:` or the entry ends in `.js`/`.ts`, it's treated as logic.

**Manifest (`my.plugin.js`):**
```javascript
export default {
  id: "my-plugin",
  hooks: {
    "astro:config:setup": "./hooks/setup.js", // Astro native hook
    "app:init": "./hooks/init.ts"             // Custom app hook
  }
}
```

#### 2. Interface Hooks (UI Plugs)
If the entry ends in `.astro`, `.svelte`, `.md`, or any other format, it's treated as a UI component.

**Manifest (`my.plugin.js`):**
```javascript
export default {
  id: "my-plugin",
  hooks: {
    "header:top": [ "./components/Banner.astro" ],
    "footer:bottom": "./components/Copyright.astro"
  }
}
```

### Consuming Hooks

#### Rendu UI (Zones)
In your Layout or components, use the `<Hook />` component to render all registered components for an ID.

```astro
---
// src/layouts/BaseLayout.astro
import Hook from "@stnd/plugins/Hook.astro";
---

<header>
  <Hook id="header:top" props={{ theme: "dark" }} />
</header>
```

#### Exécution Logique
To trigger a logic hook, use the `runHook` helper from the virtual module.

```javascript
import { runHook } from "virtual:standard/hooks";

// Trigger all registered "app:init" hooks
await runHook("app:init", { some: "data" });
```

### Middleware

Plugin middlewares are **native Astro Middlewares**. They must follow the `(context, next)` signature and call `next()` to continue the chain.

**Manifest (`auth.plugin.js`):**
```javascript
export default {
  id: "auth-plugin",
  middleware: ["./middleware.js"]
}
```

**Middleware (`./middleware.js`):**
```javascript
import { defineMiddleware } from "astro:middleware";

export const onRequest = defineMiddleware(async (context, next) => {
  console.log("Plugin middleware running...");
  // You can wrap next(), modify the response, etc.
  return next();
});
```

### Content Extensions

Plugins can define Astro Content Collections. The content config module (e.g., `content.ts`) should export the collections object or individual collection definitions.

**Manifest (`my.plugin.js`):**
```javascript
export default {
  id: "my-plugin",
  content: "./content.ts"
}
```

**Content Config (`./content.ts`):**
```typescript
import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

export const myCollection = defineCollection({
  loader: glob({ pattern: "*.md", base: "./content/my-collection" }),
  schema: z.object({ /* ... */ }),
});
```

The application's `src/content.config.ts` must then import and merge these collections:
```typescript
import { collections as pluginCollections } from "virtual:standard/content";

export const collections = {
  ...pluginCollections,
  // local collections...
};
```


## Authoring Guide

1) Place plugins under `plugins/<name>/index.plugin.js` at the project root.
2) Keep logic inside the plugin; `.astro` files should only consume model instances.
3) Prefer OKLCH and Standard tokens for styles; avoid one-off CSS unless you’re defining a temperament/theme.
4) No backward compatibility—ship only the current shape.

## Loader Behavior (Quick)

- Discovers `**/*.plugin.{js,ts}` in `pluginFolder` (default `src/plugins`; apps can override).
- `pluginLoad` accepts:
  - Bare names (auto-prefixed): `"design"`, `"themes"`, `"lab"`, etc.
  - Explicit specifiers: `"@vendor/some-plugin"` or `"./local/plugin.js"`.
- Routes, styles, scripts, head, middleware are injected per manifest.
- Integrations are forwarded to Astro via `updateConfig`.
- UI/Component extensions are exposed via `virtual:standard/components`.
- Client payload strips routes/styles/scripts/head/middleware/integrations/extensions; keeps `__importPath` for server use.

## Core Plugins (shipped)

- `design` — base stylesheet
- `themes` — temperament/theme stylesheet
- `lab` — StandardLab inspector bundle
- `content` — content route
- `robots` — robots.txt route
- `headers` — headers route
- `manifest` — web manifest route
- `sitemap` — sitemap generation

## Usage in an App

```/dev/null/astro.config.mjs#L1-20
standard({
  pluginFolder: "src/spores", // optional override
  pluginLoad: [
    "design",
    "themes",
    "lab",
    "content",
    "robots",
    "headers",
    "manifest",
    "sitemap",
  ],
});
```

## Philosophy

- Vertical slice: keep plugins self-contained.
- Zero shims: no legacy flags (`design`, `theme`, `lab`)—everything is a plugin.
- Performance and clarity: small, explicit manifests; no hidden magic.