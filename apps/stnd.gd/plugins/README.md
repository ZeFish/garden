# 🧩 The Plugin System

> _The genetic code of the Standard Garden._

A **Plugin** is a self-contained feature unit. Instead of scattering logic across 5 different folders (components, logic, styles, api), a Plugin consolidates a feature into a **single folder** that contains all related files and a `.plugin.js` file that expresses itself across all layers of the application.

## 📍 Where do they live?

All plugins live in: **`src/plugins/[plugin-name]/index.plugin.js`**

Each plugin is in its own folder to make it easy to:
- **Add**: Create a new folder with an `index.plugin.js` file
- **Disable**: Prefix the folder name with `_` (e.g., `_disabled-plugin/`)
- **Remove**: Delete the entire folder

## 🧬 Anatomy of a Plugin

Standard Garden extends the generic `@stnd/astro` plugin architecture with **five application-specific hooks**. A Plugin can manifest in up to **5 Dimensions** simultaneously. It does not need to use all of them.

### 1. The Launcher (Navigation)

- **Role:** The Guide.
- **Where:** Appears in the `Launcher` (Command Palette).
- **Trigger:** When the user types a matching query.
- **Use Case:** "Insert Gallery", "Toggle Dark Mode", "Go to Profile".
- **Type Definition:** See `types.ts` (in this directory)

### 2. The Atelier (Creation)

- **Role:** The Tool.
- **Where:** Appears in the `Writer` editor slash menu or toolbar.
- **Trigger:** When the user types `/` or clicks a toolbar icon.
- **Use Case:** Inserting markdown snippets, formatting text.
- **Type Definition:** See `types.ts` (in this directory)

### 3. The Press (Rendering)

- **Role:** The Imprint.
- **Where:** Appears in the final HTML output (processed by `StandardPress`).
- **Trigger:** Regex match on the raw content.
- **Use Case:** Transforming `::gallery::` into a CSS Grid, or `[youtube:id]` into an iframe.
- **Type Definition:** See `types.ts` (in this directory)

### 4. The Graft (Context)

- **Role:** The Connection.
- **Where:** Appears as a floating toolbar over selected text.
- **Trigger:** User highlights text on the page.
- **Use Case:** "Plant Note from Selection", "Tweet this quote".
- **Type Definition:** See `types.ts` (in this directory)

### 5. Frontmatter Enrichment (Temperament Hook)

- **Role:** Content-aware metadata enrichment.
- **Where:** Runs after frontmatter parsing, before rendering decisions.
- **Use Case:** Derive `theme`, `temperament`, or token defaults from content context.
- **Contract:** `plugin.frontmatter.enrich({ frontmatter, content, locale, visitor }) -> partial frontmatter`.

### 6. The Route Handler (Legacy)

- **Role:** Legacy catch-all intercept.
- **Status:** Avoid when possible; prefer `roots.routes` + `roots.head` injection so plugins stay self-contained and don’t patch the core catch-all.
- **Use Case:** Only when the integration cannot inject the route cleanly.
- **Type Definition:** See `types.ts` (legacy)

---

## 🌱 How to Plant a Plugin

Create a new folder and file: `src/plugins/my-feature/index.plugin.js`.

```javascript
export default {
  id: "my-feature",
  name: "My Feature",

  // BUILD-TIME: Infrastructure (optional)
  roots: {
    routes: [{ path: "/my-feature", entrypoint: "./feature.endpoint.js" }],
    styles: ["./feature.scss"],
    scripts: ["./feature.js"]
  },

  // Restrictions (optional)
  restrictions: {
    tiers: ["free", "pro"],  // Limit by user tier
    roles: ["admin"]          // Limit by user role
  },

  // RUNTIME: Standard Garden Hooks (all optional)
  
  // Layer 1: Launcher
  launcher: {
    label: "Activate Feature",
    icon: "ph:star",
    trigger: (q) => q.includes("feature"),
    action: () => console.log("Feature active!"),
  },

  // Layer 2: Atelier
  atelier: {
    slashCommand: "feature",
    insert: () => "Inserted content",
  },

  // Layer 3: Press
  press: {
    match: /::feature::/,
    render: (content) => `<div class="feature">${content}</div>`,
  },
  
  // Layer 4: Graft
  graft: {
    label: "Apply Feature",
    filter: (selection) => selection.length > 0,
    action: (selection) => console.log("Selected:", selection)
  },
  
  // Layer 5: Frontmatter Enrichment
  // frontmatter: {
  //   enrich: ({ frontmatter, content, locale, visitor }) => {
  //     // Return only the fields you want to add/override (e.g., theme/temperament)
  //     return {};
  //   }
  // },
  
  // Layer 6: Route Handler (legacy - prefer roots.routes)
  // Prefer injecting routes via roots.routes; keep this only for rare interception cases.
  // routeHandler: {
  //   match: (path) => {
  //     if (path.endsWith('/feature')) {
  //       return { notePath: path.replace(/\/feature$/, '') };
  //     }
  //     return null;
  //   },
  //   handle: async ({ matched, root, request, Astro }) => {
  //     return new Response("Feature content", {
  //       status: 200,
  //       headers: { "Content-Type": "text/html" }
  //     });
  //   }
  // }
};
```

## 🌪 The Wind (Auto-Loader)

You do not need to manually import your plugin anywhere.
The system uses the **plugin discovery system** from `@stnd/astro` to automatically discover all `.plugin.js` files at build time.

The configuration in `astro.config.mjs` points to the `src/plugins` folder:

```javascript
standard({
  pluginFolder: 'src/plugins', // Discover all plugins
})
```

Your plugins are then available via the `virtual:standard/plugins` module:

```javascript
import { modules as plugins } from 'virtual:standard/plugins';
import { getLauncherPlugins } from '@stnd/astro/plugins';

// Filter plugins by capability
const compassPlugins = getLauncherPlugins(plugins, query, visitor);
```

The filtering utilities from `@stnd/astro/plugins` provide:
- `getLauncherPlugins(allPlugins, query, visitor)` - Get compass-enabled plugins
- `getAtelierPlugins(allPlugins, visitor)` - Get atelier-enabled plugins
- `getPressPlugins(allPlugins, visitor)` - Get press-enabled plugins
- `getGraftPlugins(allPlugins, selection, visitor)` - Get graft-enabled plugins

Routes are best injected via `roots.routes` (preferred) and `roots.head` (for head assets), keeping plugins self-contained. Route handlers remain only as a legacy fallback when injection cannot cover the need.

Just create the folder and file, and it lives.

## 🚫 Disabling a Plugin

To temporarily disable a plugin without deleting it, prefix the folder name with an underscore:

```bash
# Disable the export plugin
mv export/ _export/

# Enable it again
mv _export/ export/
```

The loader automatically skips any folders that start with `_`.

## 🏗️ Architecture Note

These five hooks (Launcher, Atelier, Press, Graft, Route Handler) are **Standard Garden specific**. They are defined in `src/types/plugins.ts` and extend the generic plugin interface from `@stnd/astro/types/standard`.

The framework itself (`@stnd/astro`) provides:
- Plugin discovery via glob patterns (configured in `astro.config.mjs`)
- Virtual module generation (`virtual:standard/plugins`)
- Core filtering utilities (`@stnd/astro/plugins`)

This allows different applications to define completely different hook systems while sharing the same core infrastructure.

For more on the generic plugin architecture, see `apps/standard/PLUGIN_ARCHITECTURE.md`.
