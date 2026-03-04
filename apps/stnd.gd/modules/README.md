# 📖 The Module System

> _Each module is a self-contained section of the Standard Garden publication._

A **Module** is a vertical slice — a self-contained feature unit. Instead of scattering logic across 5 different folders (components, logic, styles, api), a Module consolidates a feature into a **single folder** that contains all related files and a `.module.js` manifest that expresses itself across all layers of the application.

The name comes from typography and bookbinding: a **module** is a section of a bound publication — a gathering of pages that form a self-contained unit of the whole book. Remove one, and the binding falls apart. These are not optional modules. They ARE the application.

## 📍 Where do they live?

All modules live in: **`module/[feature-name]/index.module.js`**

Every module is accessible via the `@module` import alias:

```javascript
import { Root } from "@module/core/models";
import { User } from "@module/core/models/User";
import Author from "@module/core/models/Author";
import { getCurrentSlug } from "@module/core/client/urls";
```

This alias is auto-registered by `@stnd/core` — no manual Vite or tsconfig wiring needed.

Each module is in its own folder to make it easy to:

- **Add**: Create a new folder with an `index.module.js` file
- **Disable**: Prefix the folder name with `_` (e.g., `_disabled-feature/`)
- **Remove**: Delete the entire folder

## 🧬 Anatomy of a Module

Standard Garden extends the generic `@stnd/core` module architecture with **application-specific hooks**. A Module can manifest in up to **5 Dimensions** simultaneously. It does not need to use all of them.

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
- **Contract:** `module.frontmatter.enrich({ frontmatter, content, locale, user }) -> partial frontmatter`.

---

## 🌱 How to Plant a Module

Create a new folder and file: `module/my-feature/index.module.js`.

```javascript
export default {
  id: "my-feature",
  name: "My Feature",

  // BUILD-TIME: Infrastructure (optional)
  roots: {
    routes: [{ path: "/my-feature", entrypoint: "./feature.endpoint.js" }],
    styles: ["./feature.scss"],
    scripts: ["./feature.js"],
  },

  // Restrictions (optional)
  restrictions: {
    tiers: ["free", "pro"],
    roles: ["admin"],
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
    action: (selection) => console.log("Selected:", selection),
  },

  // Layer 5: Frontmatter Enrichment
  // frontmatter: {
  //   enrich: ({ frontmatter, content, locale, user }) => {
  //     return {};
  //   }
  // },

  // Middleware (optional — runs in the Astro request pipeline)
  middleware: [{ entrypoint: "./middleware.ts", order: -100 }],
};
```

## 🌪 The Wind (Auto-Loader)

You do not need to manually import your module anywhere. The system uses the **discovery system** from `@stnd/core` to automatically find all `.module.js` files at build time.

The configuration in `astro.config.mjs` points to the `module` folder:

```javascript
standard({
  moduleFolder: "module", // Discover all modules (this is the default)
});
```

Your modules are then available via the `virtual:standard/modules` module:

```javascript
import { modules as modules } from "virtual:standard/modules";
```

Just create the folder and manifest, and it lives.

## 🚫 Disabling a Module

To temporarily disable a module without deleting it, prefix the folder name with an underscore:

```bash
# Disable the export module
mv export/ _export/

# Enable it again
mv _export/ export/
```

The loader automatically skips any folders that start with `_`.

## 🔀 Environment-Gated Modules

Restrict a module to specific Astro commands (`dev`, `build`, or `preview`) using the `environment` field in the manifest. The module is skipped entirely when the current command doesn't match.

```javascript
export default {
  id: "dev-tools",
  name: "Dev Tools",
  environment: "dev", // Only during `astro dev`
  // ...
};
```

Accepts a string or an array of strings:

```javascript
environment: ["dev", "preview"]; // Dev and preview, but not production build
```

Omit the field to load in all environments (the default).

## 📂 Current Modules

| Module              | Purpose                                                                                                                                                                                       |
| :------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **core** 🦴         | **Foundation** — Domain models (Root, User, Author, Note, Garden), core layouts (Base, Forest, Header, Footer), client boot, stones (shared UI). The binding that holds all modules together. |
| **pages**           | Route pages: index, slug, profile, daily, random, mycelium, pricing                                                                                                                           |
| **launcher**        | Launcher views: Login, Soul, Share, API, Welcome, Moderator                                                                                                                                   |
| **writer**          | The Writer (note editor)                                                                                                                                                                      |
| **writer-toolbar**  | Toolbar extensions for the Writer                                                                                                                                                             |
| **api**             | API route endpoints                                                                                                                                                                           |
| **cdn**             | CDN/asset handling                                                                                                                                                                            |
| **continuity**      | State continuity across navigation                                                                                                                                                            |
| **design**          | Design system extensions                                                                                                                                                                      |
| **domain-extended** | Custom domain actions                                                                                                                                                                         |
| **export**          | Note export (markdown, garden zip)                                                                                                                                                            |
| **graft**           | Graft toolbar (text selection actions)                                                                                                                                                        |
| **manual**          | Manual/documentation routes                                                                                                                                                                   |
| **moderator**       | Moderation dashboard                                                                                                                                                                          |
| **press-math**      | Math rendering (KaTeX) — moved to `@stnd/modules`                                                                                                                                             |
| **press-mermaid**   | Diagram rendering (Mermaid) — moved to `@stnd/modules`                                                                                                                                        |
| **press-p5**        | Creative coding (p5.js)                                                                                                                                                                       |
| **raw**             | Raw markdown endpoint                                                                                                                                                                         |
| **static**          | Static page rendering                                                                                                                                                                         |
| **upload-system**   | Drag & drop file uploads                                                                                                                                                                      |
| **user-feed**       | RSS feed generation                                                                                                                                                                           |

## 🏗️ Architecture Note

The application-specific hooks (Launcher, Atelier, Press, Graft) are **Standard Garden specific**. They extend the generic module interface from `@stnd/core`.

The framework itself (`@stnd/core`) provides:

- Module discovery via glob patterns (configured in `astro.config.mjs`)
- Virtual module generation (`virtual:standard/modules`)
- The `@module` import alias (auto-registered)
- Middleware chaining from module manifests

This allows different applications to define completely different hook systems while sharing the same core infrastructure.
