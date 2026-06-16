# Standard Garden - Web Application

**Pastebin for Prose. Built on the Standard Framework.**

Standard Garden is the fastest way from thought to beautiful URL. It's a digital utility powered by [**@stnd/core**](../../packages/README.md)—a comprehensive design system implementing 500 years of typographic tradition, Swiss grid systems, and mathematical precision.

---

## 🎯 What Is Standard Garden?

**A utility, not a platform.** Like WeTransfer for files or Pastebin for code, Standard Garden solves one problem exceptionally well:

> **Turn any text into a gorgeous webpage in 10 seconds. No account needed.**

### Core Beliefs

1. **Speed is Respect** - Paste, click, done. 10 seconds from thought to URL.
2. **Beauty is Default** - 500 years of design applied automatically.
3. **Friction is the Enemy** - No account, no config, just paste.
4. **Progressive Enhancement** - Anonymous → Free Account → Paid (natural path).
5. **Sustainability is Architecture** - Cloudflare edge, minimal JS, efficient storage.

---

## 🎨 Powered by Standard Framework

Standard Garden is built on **@stnd/core** v0.18.68—a comprehensive content framework that provides:

### Typography Engine (5 Locales)

- Smart quotes with locale awareness (EN, FR, DE, ES, IT)
- Proper dashes, fractions, symbols
- Orphan/widow prevention
- Automatic punctuation enhancement

### 80+ Utility Functions

```javascript
import {
  slugify,
  getExcerpt,
  formatDate,
  timeAgo,
  getReadingTime,
  validateEmail,
} from "@stnd/utils";
```

### Bidirectional Backlinks

- Wiki-style `[[linking]]`
- Automatic graph generation
- Mycelium network for related notes

### Module Architecture

- Modular, auto-discovering modules
- Routes, styles, fonts, scripts all in one place
- True feature isolation

### Grid & Design System

- 12-column Swiss grid
- Golden ratio (φ = 1.618) proportions
- Automatic light/dark theming
- 15KB CSS + 2KB JS (gzipped)

**📖 Full Standard Framework documentation**: [packages/README.md](../../packages/README.md)

---

## 🏗️ Architecture Overview

### Tech Stack

**Frontend**: Astro + Svelte 5 + **Standard Framework**

- Static-first with islands of interactivity
- View Transitions API for smooth navigation
- Standard's typography engine for classical design

**Backend**: Cloudflare Pages Functions

- Edge compute with zero cold starts
- Serverless API routes at `/api/*`

**Database**: Cloudflare D1 (SQLite)

- Full-text search with FTS5
- Self-healing indexes

**Storage**: Cloudflare R2

- Markdown files as objects
- Zero egress fees

**Search**: Cloudflare Vectorize

- AI-powered semantic search
- Mycelium network connections

### The Semantic Architecture (Physical Metaphors)

We use **physical metaphors** instead of abstract programmer naming:

| Directory          | Metaphor     | Responsibility           | Standard Features Used            |
| ------------------ | ------------ | ------------------------ | --------------------------------- |
| **`src/garden/`**  | The Domain   | Business logic, entities | Standard utils (slugify, excerpt) |
| **`src/shed/`**    | The Tools    | Shared utilities         | Standard logger, i18n             |
| **`src/press/`**   | The Printer  | Typography engine        | Standard typography, backlinks    |
| **`src/atelier/`** | The Workshop | Editor tools             | Standard markdown modules         |
| **`src/layouts/`** | The Terrain  | UI system                | Standard components, layouts      |
| **`src/compass/`** | Navigation   | Command palette          | Standard utilities                |
| **`modules/`**     | Growth       | Modules                  | Standard module architecture      |

---

## 🚀 Quick Start

### Installation

```bash
# Install dependencies
npm install

# Setup environment
cp .env.example .env
```

### Development

```bash
# Start Astro dev server (port 8089)
npm run dev

# Start with Cloudflare Wrangler (SSR, port 8088)
npm run dev:all

# Watch mode for Standard framework changes
cd ../../apps/standard
npm run dev
```

### Building

```bash
# Production build
npm run build

# Preview production build
npm run preview

# Run tests
npm run test
```

---

## 📚 Key Features Powered by Standard

### 1. **Classical Typography (Automatic)**

```typescript
// Standard's typography engine runs automatically
// on all rendered content via rehype folios

// Transforms:
"Hello" → "Hello"    // Smart quotes (locale-aware)
-- → –               // En-dash
--- → —              // Em-dash
1/2 → ½             // Unicode fractions
-> → →              // Arrows
(c) → ©             // Symbols
```

Configured in `astro.config.mjs`:

```javascript
### 2. **Bidirectional Backlinks**
  integrations: [
    standard({
      typography: {
        enableSmartQuotes: true,
        enableWidowPrevention: true,
        defaultLocale: 'en'
      },
      moduleFolder: 'modules'
    })
  ]
})
```

### 2. **Bidirectional Backlinks**

```markdown
---
title: "Typography in Digital Gardens"
---

This note explores [[Swiss Design]] and [[Golden Ratio]].
Those pages automatically show this note in their backlinks!
```

Rendered with Standard's components:

```astro
---
import Backlinks from '@stnd/modules/components/Backlinks'
---

<Backlinks />
```

### 3. **Content Utilities**

```typescript
import {
  slugify,
  getExcerpt,
  formatDate,
  getReadingTime,
  extractImageUrls,
} from "@stnd/utils";

// Process notes
const slug = slugify(title); // "my-note"
const excerpt = getExcerpt(body, { maxWords: 50 });
const time = getReadingTime(body); // "5 minutes"
const date = formatDate(created, "dot"); // "25.01.08"
const images = extractImageUrls(content); // ["img1.jpg", "img2.png"]
```

### 4. **Standard Modules**

Standard Garden uses Standard's module architecture for modular features:

```typescript
// modules/editor/editor.module.ts
export default {
  id: "editor",
  roots: {
    routes: [{ path: "/edit", entrypoint: "./pages/edit.astro" }],
    styles: ["./editor.css"],
    fonts: [{ source: "package", files: ["@fontsource-variable/inter"] }],
  },
};
```

**Auto-discovered** on build—no manual configuration!

### 5. **Six Temperaments (Design Systems)**

Standard Garden extends Standard's design tokens with six content-aware themes:

1. **The Construct (International)** - Swiss minimalism
2. **The Blueprint (Technical)** - Monospace, graph paper
3. **The Letter (Humanist)** - Warm serif, cream paper
4. **The Chronicle (Editorial)** - Newspaper authority
5. **The Treatise (Academic)** - Journal-style, sidenotes
6. **The Exhibit (Gallery)** - Museum minimalism

All built on Standard's CSS variables:

```css
:root {
  --color-background: ...; /* Page background (Standard token) */
  --color-foreground: ...; /* Text color (Standard token) */
  --color-accent: ...; /* Primary action color (Standard token) */
  --measure: 60rem; /* Standard's optimal reading width */
}
```

---

## 🌱 The Profile Note (root note model)

> **File-over-app:** a user's **root note** — the one whose frontmatter declares
> `permalink: "/"` (slug `""`) — IS their garden's home. One note, three roles:
>
> 1. **frontmatter = garden-wide defaults.** Its theme tokens + `theme` preset
>    cascade _under_ every other note (`theme ← profile ← note`), so the whole
>    garden inherits a look unless a note overrides a key. (`Note.render` +
>    `Note.loadProfileDefaults`.)
> 2. **body = the account page** rendered at `/@user`
>    (`modules/core/routes/@[username].astro` — renders the root note's body +
>    applies its design via `Base`). ✅ live.
> 3. **`​```css` blocks = garden-wide CSS** (sanitized, origin-isolated). ⏳ not
>    yet built — the security piece, coupled to per-user sub-domains.
>
> **One slug resolver** — `Note.resolveFrontmatterSlug` (`permalink` > `slug`,
> allows `""`) — is honored by the publish route, `Note.create`, AND
> `Note.update`, so `permalink: "/"` lands at slug `""` idempotently from both
> Obsidian **and** the web writer. `Note.update` also treats frontmatter
> `visibility` as the source of truth. Schema: `packages/utils/profile-schema.js`.
>
> Known follow-ups: DELETE of the root note (no body → permalink not honored),
> writer URL stale after a slug move (needs redirect), cascade does a DB query
> per render (cache on `Author`), profile note must be `visibility: public`.

---

## 🛠️ Standard Framework Integration

### Remark/Rehype Modules Used

```javascript
// Automatically configured by Standard integration
import remarkBacklinks from "@stnd/press/remark/backlinks";
import remarkTags from "@stnd/press/remark/tags";
import remarkObsidianLinks from "@stnd/press/remark/obsidian-links";
import rehypeTypography from "@stnd/press/rehype/typography";
```

### Components Available

```astro
---
import Menu from '@stnd/ui/Menu'
import Backlinks from '@stnd/ui/Backlinks'
import ReadingTime from '@stnd/ui/ReadingTime'
import Base from '@stnd/layout/Base'
---

<Base>
  <Menu depth={2} />
  <article>
    <ReadingTime content={content} />
    <!-- Your content -->
  </article>
  <Backlinks />
</Base>
```

### Utilities Available

Over **80 utility functions** from Standard:

**Text Processing**:

- `slugify()`, `sanitizeSlugForFilename()`, `generateShortId()`

**Content Extraction**:

- `getExcerpt()`, `firstParagraph()`, `excerptWords()`
- `extractFirstImage()`, `extractImageUrls()`

**HTML Manipulation**:

- `removeTags()`, `filterTags()`, `keepParagraphsWithImages()`

**Date & Time**:

- `formatDate()`, `getYear()`, `timeAgo()`

**Analytics**:

- `getReadingTime()`, `numberOfWords()`

**Validation**:

- `validateEmail()`, `isNanoId()`, `isExternal()`

**Data**:

- `deepMerge()`, `splitText()`, `filterData()`

**See full API**: [packages/README.md](../../packages/README.md)

---

## 📋 Development Commands

### Standard-Specific

```bash
# Update Standard framework to latest
npm run update

# Check Standard integration health
cd ../../apps/standard && npm run check
```

### Database

```bash
# Reset local D1 with fresh data
npm run db:reset:local

# Manage notes via CLI
node scripts/manage-notes.mjs
```

### Testing

```bash
# All tests
npm run test

# Unit tests (Vitest)
npm run test:unit

# E2E tests (Playwright)
npm run test:e2e

# Test UI mode
npm run test:ui
```

---

## 📖 Documentation

### Internal Docs

- **[ARCHITECTURE.md](./docs/ARCHITECTURE.md)** - Modular monolith structure
- **[FRONTMATTER_SCHEMA.md](./docs/FRONTMATTER_SCHEMA.md)** - Note metadata
- **[BACKLINKS.md](./docs/BACKLINKS.md)** - Wiki-style linking system
- **[I18N_IMPLEMENTATION.md](./docs/I18N_IMPLEMENTATION.md)** - Multi-language support

### Standard Framework Docs

- **[Standard README](../../apps/standard/README.md)** - Full framework documentation
- **[Standard Website](https://standard.ffp.co)** - Live documentation site
- **[Standard GitHub](https://github.com/ZeFish/Standard)** - Source repository

### Project Docs (Root)

- **[AGENTS.md](../../AGENTS.md)** - AI collaboration guide
- **[ATLAS.md](../../ATLAS.md)** - Design philosophy
- **[CHANGELOG.md](../../CHANGELOG.md)** - Release history

---

## 🎓 Key Architectural Decisions

### 1. **Standard Framework for Typography**

**Why**: 500 years of typographic tradition implemented in 15KB CSS + 2KB JS. We get:

- Smart quotes, proper punctuation (automatic)
- Golden ratio proportions
- Swiss grid system
- Locale-aware typography (5 languages)
- Orphan/widow prevention

**Alternative considered**: Building our own → Rejected (reinventing the wheel)

### 2. **Module Architecture**

**Why**: Standard's module system allows true modular features. Each module is:

- Self-contained (routes, styles, fonts, scripts)
- Auto-discovered (no manual config)
- Removable without breaking others

**Pattern**:

```typescript
// One file describes the entire feature
export default {
  id: "feature-name",
  roots: { routes: [...], styles: [...], fonts: [...] }
}
```

### 3. **Physical Metaphors**

**Why**: Code reads like a place you visit, not abstract computer science.

- `garden/` not `domain/`
- `shed/` not `utils/`
- `press/` not `renderer/`
- `atelier/` not `editor/`

Makes onboarding intuitive—even non-programmers understand the structure.

### 4. **Cloudflare Edge Stack**

**Why**: Standard Framework + Cloudflare = perfect match:

- Edge delivery (Standard's static output)
- Zero cold starts (Standard's minimal JS)
- D1/R2 storage (Standard's content collections)
- Vectorize search (Standard's backlinks graph)

Cost: **<$200/month** at 10K users.

---

## 🤝 Contributing

### Getting Started

1. **Read** [AGENTS.md](../../AGENTS.md) - Understand metaphors and mission
2. **Study** [Standard README](../../apps/standard/README.md) - Learn framework capabilities
3. **Check** [ARCHITECTURE.md](./docs/ARCHITECTURE.md) - Understand structure
4. **Respect** the metaphors - Call it `Garden`, not `Domain`

### Development Workflow

```bash
# 1. Create feature branch
git checkout -b feature/my-feature

# 2. Develop with hot reload
npm run dev

# 3. Test thoroughly
npm run test

# 4. Build production
npm run build

# 5. Document changes
node scripts/manage-notes.mjs create "Feature Title" "Description..."

# 6. Commit with meaningful message
npm run commit
```

### Code Standards

- **Svelte 5 Runes only** - Use `$state`, `$derived`, `$effect`
- **Physical metaphors** - Never create `utils/`, use `shed/`
- **Standard utilities** - Import from `@stnd/utils` before writing custom
- **Document "why"** - Explain reasoning in comments

---

## 💚 Philosophy

Standard Garden is **not just a codebase**—it's a statement about what the web should be.

Every line of code votes for:

- **Beauty** over expediency
- **Simplicity** over feature bloat
- **Sustainability** over growth-at-all-costs
- **Craft** over convenience

We build on the **shoulders of giants**:

- Johannes Gutenberg (baseline grid, 1455)
- Aldus Manutius (optimal line height, 1501)
- Josef Müller-Brockmann (Swiss grid systems)
- Robert Bringhurst (typographic wisdom)

And we extend their principles with modern tools:

- **Standard Framework** (classical design meets modern web)
- **Cloudflare Edge** (sustainable infrastructure)
- **Astro + Svelte** (minimal JavaScript, maximum performance)

---

## 📄 License

Part of the Standard Garden ecosystem.

---

## 🔗 Links

- **Standard Framework**: [apps/standard/README.md](../../apps/standard/README.md)
- **Standard Website**: [standard.ffp.co](https://standard.ffp.co)
- **Standard GitHub**: [github.com/ZeFish/Standard](https://github.com/ZeFish/Standard)
- **Standard npm**: [@stnd/core](https://www.npmjs.com/package/@stnd/core)

---

**Standard Garden** — Pastebin for prose. Built with craft. ✨

> "The details are not the details. They make the design."  
> — Charles Eames
