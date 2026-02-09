# 📖 The Folio System

> _Each folio is a self-contained section of the Standard Garden publication._

A **Folio** is a vertical slice — a self-contained feature unit. Instead of scattering logic across 5 different folders (components, logic, styles, api), a Folio consolidates a feature into a **single folder** that contains all related files and a `.folio.js` manifest that expresses itself across all layers of the application.

The name comes from typography and bookbinding: a **folio** is a section of a bound publication — a gathering of pages that form a self-contained unit of the whole book. Remove one, and the binding falls apart. These are not optional plugins. They ARE the application.

## 📍 Where do they live?

All folios live in: **`folio/[feature-name]/index.folio.js`**

Every folio is accessible via the `@folio` import alias:

```javascript
import { Root } from '@folio/spine/models';
import { Visitor } from '@folio/spine/models/Visitor';
import Author from '@folio/spine/models/Author';
import { getCurrentSlug } from '@folio/spine/client/urls';
```

This alias is auto-registered by `@stnd/astro` — no manual Vite or tsconfig wiring needed.

Each folio is in its own folder to make it easy to:
- **Add**: Create a new folder with an `index.folio.js` file
- **Disable**: Prefix the folder name with `_` (e.g., `_disabled-feature/`)
- **Remove**: Delete the entire folder

## 🧬 Anatomy of a Folio

Standard Garden extends the generic `@stnd/astro` folio architecture with **application-specific hooks**. A Folio can manifest in up to **5 Dimensions** simultaneously. It does not need to use all of them.

### 1. The Launcher (Navigation)

- **Role:** The Guide.
- **Where:** Appears in the `Launcher` (Command Palette).
- **Trigger:** When the user types a matching query.
- **Use Case:** "Insert Gallery", "Toggle Dark Mode", "Go to Profile".

### 2. The Atelier (Creation)

- **Role:** The Tool.
- **Where:** Appears in the `Writer` editor slash menu or toolbar.
- **Trigger:** When the user types `/` or clicks a toolbar icon.
- **Use Case:** Inserting markdown snippets, formatting text.

### 3. The Press (Rendering)

- **Role:** The Imprint.
- **Where:** Appears in the final HTML output (processed by `StandardPress`).
- **Trigger:** Regex match on the raw content.
- **Use Case:** Transforming `::gallery::` into a CSS Grid, or `[youtube:id]` into an iframe.

### 4. The Graft (Context)

- **Role:** The Connection.
- **Where:** Appears as a floating toolbar over selected text.
- **Trigger:** User highlights text on the page.
- **Use Case:** "Plant Note from Selection", "Tweet this quote".

### 5. Frontmatter Enrichment (Temperament Hook)

- **Role:** Content-aware metadata enrichment.
- **Where:** Runs after frontmatter parsing, before rendering decisions.
- **Use Case:** Derive `theme`, `temperament`, or token defaults from content context.
- **Contract:** `folio.frontmatter.enrich({ frontmatter, content, locale, visitor }) -> partial frontmatter`.

---

## 🌱 How to Plant a Folio

Create a new folder and file: `folio/my-feature/index.folio.js`.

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
    tiers: ["free", "pro"],
    roles: ["admin"]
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
  //     return {};
  //   }
  // },

  // Middleware (optional — runs in the Astro request pipeline)
  middleware: [
    { entrypoint: "./middleware.ts", order: -100 }
  ],
};
```

## 🌪 The Wind (Auto-Loader)

You do not need to manually import your folio anywhere. The system uses the **discovery system** from `@stnd/astro` to automatically find all `.folio.js` files at build time.

The configuration in `astro.config.mjs` points to the `folio` folder:

```javascript
standard({
  pluginFolder: 'folio', // Discover all folios (this is the default)
})
```

Your folios are then available via the `virtual:standard/plugins` module:

```javascript
import { modules as plugins } from 'virtual:standard/plugins';
```

Just create the folder and manifest, and it lives.

## 🚫 Disabling a Folio

To temporarily disable a folio without deleting it, prefix the folder name with an underscore:

```bash
# Disable the export folio
mv export/ _export/

# Enable it again
mv _export/ export/
```

The loader automatically skips any folders that start with `_`.

## 📂 Current Folios

| Folio | Purpose |
| :--- | :--- |
| **spine** 🦴 | **Foundation** — Domain models (Root, Visitor, Author, Note, Garden), core layouts (Base, Forest, Header, Footer), client boot, stones (shared UI). The binding that holds all folios together. |
| **pages** | Route pages: index, slug, profile, daily, random, mycelium, pricing |
| **launcher** | Launcher views: Login, Soul, Share, API, Welcome, Moderator |
| **writer** | The Writer (note editor) |
| **writer-toolbar** | Toolbar extensions for the Writer |
| **api** | API route endpoints |
| **cdn** | CDN/asset handling |
| **continuity** | State continuity across navigation |
| **design** | Design system extensions |
| **domain-extended** | Custom domain actions |
| **export** | Note export (markdown, garden zip) |
| **graft** | Graft toolbar (text selection actions) |
| **manual** | Manual/documentation routes |
| **moderator** | Moderation dashboard |
| **press-math** | Math rendering (KaTeX) |
| **press-mermaid** | Diagram rendering (Mermaid) |
| **press-p5** | Creative coding (p5.js) |
| **raw** | Raw markdown endpoint |
| **static** | Static page rendering |
| **upload-system** | Drag & drop file uploads |
| **user-feed** | RSS feed generation |

## 🏗️ Architecture Note

The application-specific hooks (Launcher, Atelier, Press, Graft) are **Standard Garden specific**. They extend the generic folio interface from `@stnd/astro`.

The framework itself (`@stnd/astro`) provides:
- Folio discovery via glob patterns (configured in `astro.config.mjs`)
- Virtual module generation (`virtual:standard/plugins`)
- The `@folio` import alias (auto-registered)
- Middleware chaining from folio manifests

This allows different applications to define completely different hook systems while sharing the same core infrastructure.