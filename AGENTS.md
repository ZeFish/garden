# Agent Collaboration Guide


Projects:
Standard (@stnd/)
packages/

Standard Landing page (stnd.build)
packages/stnd-landing

Standard Garden (standard.garden)
apps/web

Standard Garden External Api (api.standard.garden)
apps/api

Standard Garden CLI (@stnd/garden)
apps/cli

Standard Garden MacOs Software
apps/macos

Standard Garden Obsidian Plugin
apps/obsidian

L'art d'enseigner (lartdenseigner.com)
apps/artenseigner


Welcome back! This file is your comprehensive guide to understanding and contributing to **Standard Garden**.



---

# RULES
- Never keep any shim or backward compatibility unless stated otherwise.
- Use dry code. Before writing any method or helper, make sure there is not one already doing the job and if you have to create one, put it in the proper file. Not inline.
- Use Astro native feature as much as possible.
- .astro file should only contain model instance usage and no logic. The server side logic is only permitted inside model class and helpers file
- Understand the different layers of coding.
	- main Astro website (src folder) act a the core and main controller. The code and logic should be minimal and only about the core function. Everything start from the root mode that act as the orchestrator. There is a visitor model too and all the core project specific model are in the folder (model)
	- Standard Integration: every repeating logic that are sharable from project to project are distributed by this integration. It should offer all the needs to customize on a project basis. There might be time where we need to add update or refactor code in that home integration. The goal is to encapsulate all the repeatable logic. it offer the base css framework, client and server side helper as well as a list of component and text file.md stating in details the code it offer and how to develop
	- Standard Plugin System : the integration offer a plugin system to enabled us to add functionality to our website. The standard integration gives us the plugin loader and the all the necessary logic to be able to add as many hook as we could need to add in the core website. That’s the main way of adding feature and managing our code. That way, we have a clean core that is concentrated on layout and core functionality. Standard integration gaves us a tested foundation upon wich we can rely. And the plugin system enable us to add as many feature as we want without over complicating things in the core. The plugin system give access to all Astro internal hook system like routing and miiddleware in addition to all the hook added in the core
- plugin architecture follow the vertical slice approach and should be all encapsulated in their own folder.
- The core should never be touch unless the user as specified otherwise. If a modification needs to be done, ask the user.
- File with // @agents lock true in the upper part cannot be modified unless asked to the user and given the permission to do so.
- if you detect anything that goes against the rules. Add it to your task list. Proper and clean code architecture is what’s keep the project going onward

## 🌱 The Soul of Standard Garden

**Standard Garden is "Pastebin for prose"—the fastest way from thought to beautiful URL.**

### What We Actually Are

Standard Garden is a **utility**, not a platform. Like WeTransfer for files or Pastebin for code, we solve one problem exceptionally well:

**Turn any text into a gorgeous webpage in 10 seconds. No account needed.**

---

## 🎨 Built on Standard Framework

Standard Garden is powered by **[@stnd/astro](apps/standard/README.md)** v0.18.68—a comprehensive content framework that brings 500 years of typographic tradition to the modern web.

### What Standard Framework Provides

**Typography Engine** (5 locales: EN, FR, DE, ES, IT):
- Smart quotes with locale awareness (" → ")
- Proper dashes (-- → –, --- → —)
- Unicode fractions (1/2 → ½)
- Arrows and symbols (-> → →, (c) → ©)
- Orphan/widow prevention
- Automatic punctuation enhancement

**80+ Utility Functions**:
```javascript
import { 
  slugify, getExcerpt, formatDate, 
  timeAgo, getReadingTime, extractImageUrls 
} from '@stnd/astro/utils'
```

**Bidirectional Backlinks**:
- Wiki-style `[[linking]]`
- Automatic graph generation
- Mycelium network for discovery

**Spore Architecture**:
- Modular, auto-discovering plugins
- Routes, styles, fonts, scripts in one place
- True feature isolation

**Grid & Design System**:
- 12-column Swiss grid
- Golden ratio (φ = 1.618) proportions
- Automatic light/dark theming
- 15KB CSS + 2KB JS (gzipped)

**📖 Full documentation**: [apps/standard/README.md](apps/standard/README.md)

---

## 🎯 Our Manifesto

We believe:

1. **Speed is Respect** - The web makes sharing text too hard. Open Google Docs, format, set sharing, copy link, explain permissions. We say: paste, click, done. 10 seconds from thought to beautiful URL.

2. **Beauty is Default** - 500 years of typographic refinement (Gutenberg's baseline grid, Aldus Manutius's proportions, Josef Müller-Brockmann's Swiss precision) applied automatically via Standard Framework. Your mom's recipe looks like a cookbook. Your brother's snowmobile fix looks like a manual.

3. **Friction is the Enemy** - No account required to start. No configuration. No "set up your blog." Just paste and share. Like Pastebin, but your content looks professional.

4. **Progressive Enhancement** - Start anonymous (7 days, free). Love it? Create account (10 notes, permanent, free). Need more? Upgrade ($4/month, unlimited). Natural progression, no pressure.

5. **Sustainability is Architecture** - Cloudflare edge delivery, zero servers, minimal payloads (Standard Framework: 15KB CSS + 2KB JS). 10,000 users cost <$200/month. Efficiency isn't just ethics—it's how we stay free forever.

6. **Discovery is Bonus** - Backlinks (powered by Standard's wiki-linking) connect related notes. The "mycelium" network emerges naturally. But you don't need this—the utility works alone. Like how Pastebin has "trending" but you don't need it.

### The Vision

Standard Garden is the **fastest way to share anything online**:
- **For families**: Mom pastes recipes, brother documents repairs, girlfriend shares poems
- **For hobbyists**: Mechanics, knitters, gardeners, cooks documenting what they learned
- **For researchers**: Students, teachers, amateur scientists sharing findings
- **For creators**: Writers, poets, developers needing quick beautiful output

We're not a "digital garden platform." We're not competing with Notion or Obsidian Publish.

**We're competing with Google Docs and Pastebin. And we're prettier than both.**

This isn't a startup. It's a **utility that pays for itself**—like WeTransfer, but for thoughts.

---

## 🏗️ Architecture Overview

Standard Garden is a **monorepo** with three main applications:

```
Standard-Garden/
├── apps/
│   ├── standard/     # The framework itself (15KB CSS + 2KB JS)
│   │   ├── astro/    # Astro integration + plugins
│   │   ├── core/     # Logger, i18n, auth utilities
│   │   ├── framework/# CSS/JS source files
│   │   └── lib/      # Compiled assets
│   │
│   ├── web/          # Main frontend (Astro + Svelte 5)
│   │   ├── src/
│   │   │   ├── garden/     # Domain logic (powered by Standard utils)
│   │   │   ├── shed/       # Tools (uses Standard logger, i18n)
│   │   │   ├── press/      # Typography (uses Standard engine)
│   │   │   ├── atelier/    # Editor (uses Standard markdown)
│   │   │   ├── landscape/  # UI (uses Standard components)
│   │   │   ├── compass/    # Navigation (uses Standard utils)
│   │   │   └── spores/     # Plugins (Standard spore architecture)
│   │   └── functions/      # Cloudflare Pages Functions
│   │
│   ├── api/          # Standalone Cloudflare Worker (optional)
│   └── obsidian/     # Obsidian plugin for seamless publishing
│
├── packages/
│   └── cli/          # Command-line tool for power users
│
└── scripts/          # Development and database management tools
```

### The Semantic Architecture (Physical Metaphors)

We have abandoned abstract programmer naming ("utils", "components", "services") for **Semantic Physical Metaphors**. The codebase mimics the structure of a real workshop and garden.

| Directory | Metaphor | Responsibility | Standard Features Used |
| :--- | :--- | :--- | :--- |
| **`src/garden/`** | **The Domain** | Business logic, Entities, Rules | Standard utils (slugify, excerpt, timeAgo) |
| **`src/client/`** | **The Interface** | Client-side OS, Browser interactions, UI utilities | Standard client utilities, State management |
| **`src/shed/`** | **The Tools** | Pure utilities (server/client agnostic) | Standard logger, i18n |
| **`src/press/`** | **The Printer** | Typography engine | Standard typography, rehype/remark plugins |
| **`src/atelier/`** | **The Workshop** | Editor & Creation tools | Standard markdown, backlinks |
| **`src/landscape/`** | **The Terrain** | UI System, Layouts, Components | Standard layouts, components, grid |
| **`src/compass/`** | **Navigation** | The Compass, Command Palette, Routing | Standard utils, permalink generation |
| **`src/spores/`** | **Growth** | Plugins, Extensions | Standard spore architecture |

---

## 👥 Who Actually Uses This

### The Real Users (Not Theory, Reality)

**We're NOT building for**:
- ❌ "Digital gardeners" (too niche)
- ❌ "Knowledge workers" (they have Notion)
- ❌ "Content creators" (they want audience/SEO)
- ❌ "Everyone" (unrealistic)

**We're building for people who need to share text RIGHT NOW**:

### **Persona 1: The Quick Sharer** (Primary audience - millions)

**Who**: Anyone with something to say immediately.
**Use cases**: Recipes, repair logs, poems, thoughts.
**Why us**: Faster than Docs, prettier than Pastebin (thanks to Standard), no ads.

### **Persona 2: The Hobbyist Documenter** (Secondary - hundreds of thousands)

**Who**: Mechanics, knitters, gardeners, cooks.
**Use cases**: "How I fixed the 1967 Ski-Doo carburetor".
**Why us**: Professional look (Standard's typography), permanent link, no blog setup.

### **Persona 3: The Researcher/Teacher** (Tertiary - tens of thousands)

**Who**: Students, teachers, hobbyist researchers.
**Use cases**: Study guides, assignment instructions, local history.
**Why us**: Academic typography (Standard's 5 locales) = credibility.

### **Persona 4: The Obsidian Power User** (Niche but pays - thousands)

**Who**: People who already live in Obsidian.
**Use cases**: Publishing select notes, building personal brand.
**Why us**: Cheaper than Obsidian Publish ($4 vs $8), prettier defaults (Standard Framework), better backlinks.

---

## 💰 Revenue Model Reality Check

### **The Math**:

- **Free Tier (Anonymous)**: Unlimited pastes (7-day lifespan). Cost: Minimal.
- **Free Tier (Account)**: 10 notes, permanent. Cost: ~$0.005/user/month.
- **Paid Tier ($4/month)**: Unlimited notes, private notes, custom domain.

### **Realistic Projections**:

**Year 1**: 100K pastes, 10K accounts, 1K paid = $4,000/month
**Infrastructure cost**: ~$200/month at 10K users (Cloudflare + Standard Framework efficiency)
**Net at Year 1**: $3,800/month = $45,600/year

**This is viable.** Not a unicorn, but a sustainable side income that could become your salary.

---

## 📂 Key Files & Directories

### 🌿 `src/garden/` (The Domain Core)
**"The Garden is the place. The Note is the flower. The Mycelium is the network."**

- **`Garden.ts`**: The context entry point. Uses Standard's logger and utils.
- **`Note.ts`**: A single content item. Uses Standard's slugify, excerpt, timeAgo.
- **`Mycelium.ts`**: The network query engine. Powered by Standard's backlinks.
- **`Visitor.ts`**: The actor (User/Guest). Handles permissions.
- **`Gardener.ts`**: The owner/admin logic.

**Core Pattern**:
```typescript
// 1. Create Root (Context)
const root = await Root.create(context);
const garden = root.garden;

// 2. Harvest a single flower (Note)
const note = await garden.harvest("slug");

// 3. Query the network (Mycelium - uses Standard backlinks)
const notes = await garden.mycelium.search("typography");
```

### 🌐 `src/client/` (The Client-Side OS)
**"Where the browser comes alive."**

The client directory contains all browser-specific code and interactions:

- **`boot.js`**: System initialization orchestrator (auth, theme, keyboard, Compass)
- **`auth.js`**: Client-side auth state hydration
- **`keyboard.js`**: Global keyboard shortcuts and commands
- **`gestures.js`**: Touch gestures (swipe back, double-click)
- **`router.js`**: URL parameter handling and routing actions
- **`backpack.js`**: Lightweight analytics and global listeners
- **`store.js`**: Nanostores for client-side state management
- **`toast.js`**: Toast notification system
- **`ui-utils.js`**: Client UI helpers (redirect, gate controls)
- **`continuity.js`**: Scroll position restoration
- **`index.js`**: Public exports for the client OS

### 🏚️ `src/shed/` (The Pure Utilities)
**"A well-organized shed makes for a happy gardener."**

The shed now contains only pure, framework-agnostic utilities:

- **`routing.js`**: URL parsing and construction (works server-side and client-side)
- **`document-converter.js`**: File format conversion utilities
- **`tools.js`**: General helpers (re-exports from Standard utils)
- **`i18n/`**: Internationalization utilities

### 🖨️ `src/press/` (The Typography Engine)
**"A printing press for the web."**

- **`engine.js`**: Wraps Standard's markdown rendering pipeline.
- **`content.js`**: Content analysis using Standard's getReadingTime, getExcerpt.
- **`headings.js`**: TOC extraction.
- **`theme/`**: The Six Standards (built on Standard Framework design tokens).

### 🎨 `src/atelier/` (The Workshop)
**"Where the work gets done."**

- **`Writer.astro`**: Server-side wrapper.
- **`standard-editor.ts`**: Editor logic with Standard utilities.

### 🏔️ `src/landscape/` (The UI System)
**"The physical environment."**

- **`Canopy.astro`**: Header / Top navigation (uses Standard components).
- **`Earth.astro`**: Footer / Base.
- **`Forest/`**: Collection displays (uses Standard grid).
- **`Sky.astro`**: Meta tags (uses Standard Meta component).
- **`stones/`**: Atomic UI components (built with Standard design tokens).

### 🧭 `src/compass/` (The Compass)
**"Finding your way."**

- **`Compass.svelte`**: Command Palette UI (`Cmd+K`).
- **`CompassModel.ts`**: Consolidated logic (state, utilities, directives).
- **`modules/`**: Pluggable commands.
- **`views/`**: Complex UI views (login, settings, etc.).

### 🍄 `src/spores/` (The Plugins)
**"Growth and extension."**

Uses **Standard's Spore Architecture**:
```typescript
// Each spore is auto-discovered
export default {
  id: "feature-name",
  roots: {
    routes: [...],
    styles: [...],
    fonts: [...]
  }
}
```

- **`core-markdown`**: Base markdown (Standard plugins).
- **`typography`**: Advanced rules (Standard typography engine).
- **`visual-mermaid`**: Diagram support.

---

## 🎨 Design Principles & The Visual Language

### **1. Beauty by Default (The Six Standards)**
We do not ask users to design. We apply 500 years of typographic refinement automatically **via Standard Framework**.

The **Press** engine (powered by Standard) analyzes content and applies one of six Temperaments:

1. **The Construct (International)** - Swiss minimalism (uses Standard's Inter variable font)
2. **The Blueprint (Technical)** - Monospace, graph paper (Standard's IBM Plex Mono)
3. **The Letter (Humanist)** - Warm, serif (Standard's Instrument Serif)
4. **The Chronicle (Editorial)** - Newspaper authority (Standard's Newsreader)
5. **The Treatise (Academic)** - Sidenotes, aged paper
6. **The Exhibit (Gallery)** - Minimalist

All built on **Standard Framework's design tokens**:
```css
/* Standard provides the foundation */
--ratio: 1.618;                    /* Golden ratio */
--scale-0: 1rem;                   /* Base unit */
--line-width: 60rem;               /* Optimal reading width */
```

### **2. Standard Framework Tokens**
We use Standard Framework's official CSS tokens:

```css
--color-background: ...;      /* Page background (Standard token) */
--color-foreground: ...;      /* Text color (Standard token) */
--color-accent: ...;          /* Primary action color (Standard token) */
--color-muted: ...;           /* Metadata/secondary text (Standard token) */
--color-border: ...;          /* Borders and dividers (Standard token) */
```

### **3. Standard's Typography Magic**
Standard Framework handles:
- Smart quotes with locale awareness (5 languages)
- Proper dashes and punctuation
- Orphan/widow prevention
- Fractions and symbols
- Number formatting
- All automatic, all beautiful

### **4. Speed First**
Every design decision optimizes for "paste → beautiful link" speed. Standard Framework's 15KB CSS + 2KB JS keeps it fast.

---

## 🛠️ Standard Framework Integration

### Available Utilities (80+)

```javascript
import { 
  // Text processing
  slugify, sanitizeSlugForFilename, generateShortId,
  
  // Content extraction
  getExcerpt, firstParagraph, excerptWords,
  extractFirstImage, extractImageUrls,
  
  // HTML manipulation
  removeTags, filterTags, keepParagraphsWithImages,
  
  // Date & time
  formatDate, getYear, timeAgo,
  
  // Analytics
  getReadingTime, numberOfWords,
  
  // Validation
  validateEmail, isNanoId, isExternal,
  
  // Data
  deepMerge, splitText, filterData
} from '@stnd/astro/utils'
```

### Available Components

```astro
---
import Menu from '@stnd/astro/components/Menu'
import Backlinks from '@stnd/astro/components/Backlinks'
import ReadingTime from '@stnd/astro/components/ReadingTime'
import Base from '@stnd/astro/layouts/Base'
import Meta from '@stnd/astro/layouts/Meta'
---
```

### Remark/Rehype Plugins

Automatically configured by Standard integration:
- `remarkBacklinks` - Wiki-style `[[linking]]`
- `remarkTags` - Wrap `#hashtags`
- `remarkObsidianLinks` - Obsidian-style links
- `remarkEscapeCode` - Protect fragile code blocks
- `rehypeTypography` - Classical typography rules (5 locales)

### Logger System

```javascript
import logger from '@stnd/astro/logger'
const log = logger({ scope: 'Garden', verbose: true })

log.info('Planting new note', { slug })
log.success('Note planted successfully')
log.warn('Missing frontmatter field')
log.error('Failed to save', error)
log.debug('Raw data:', data)  // Only if verbose: true
```

**📖 Full API**: [apps/standard/README.md](apps/standard/README.md)

---

## 📝 Documentation Philosophy

**Standard Garden documents itself through its own system.**

### The Living Garden Approach

1. **Document in the Dev Database** - Use `manage-notes.mjs` to create notes.
2. **Write for Humans** - Use "we", be conversational.
3. **Link Everything** - Reference related notes (powered by Standard backlinks).
4. **Code Examples** - Show real implementation.

### Note Writing Template

```bash
node scripts/manage-notes.mjs create "Feature/Fix Title" "
We implemented [feature] using Standard Framework's [utility].

## Context
[Why this was needed]

## Implementation
[Technical details - mention Standard features used]

### Key Files Modified
- \`src/garden/Note.ts\` (uses Standard's slugify, excerpt)
- \`src/press/engine.js\` (wraps Standard's typography)

## Code Examples
\`\`\`javascript
import { slugify, getExcerpt } from '@stnd/astro/utils'
// Show actual implementation
\`\`\`

## Standard Framework Reference
- [Typography Engine](../../apps/standard/README.md#typography-engine)
- [Utility Functions](../../apps/standard/README.md#utilities)
" public
```

---

## 🎯 Your Role as AI Collaborator

### Primary Responsibilities

1. **Respect the Metaphors**: Do not create a `utils` folder. Put it in the `shed`. Do not call it a `Repository`, call it `Mycelium` or `Garden`.

2. **Use Standard Framework**: Before writing custom utilities, check if Standard provides it. Import from `@stnd/astro/utils` first.

3. **Write Svelte 5 Runes**: Use `$state`, `$derived`, `$effect`. No legacy Svelte.

4. **Document "Why"**: Explain your reasoning in comments and commit messages. Mention which Standard features you used.

5. **Vertical Slice**: Keep related code together. If it's a plugin, use Standard's spore architecture.

---

## 🔍 Common Patterns & Conventions

### API Endpoint Pattern (The Garden Way)

```javascript
// apps/web/src/pages/api/notes/[slug].js
import Root from '../../../garden/Root';
import { slugify, getExcerpt } from '@stnd/astro/utils';
import logger from '@stnd/astro/logger';

const log = logger({ scope: 'API' });

export async function GET(context) {
  // 1. Create Root
  const root = await Root.create(context);
  const { garden, visitor } = root;
  const { slug } = context.params;
  
  // 2. Harvest the Note (uses Standard slugify internally)
  const note = await garden.harvest(slug);
  
  if (!note) return new Response("Not found", { status: 404 });
  
  // 3. Check Permissions
  if (!visitor.canView(note).allowed) {
    return new Response("Forbidden", { status: 403 });
  }
  
  // 4. Process with Standard utilities
  const excerpt = getExcerpt(note.content, { maxWords: 50 });
  
  // 5. Render (Standard's typography engine)
  const { html } = await garden.render(note);
  
  log.success('Note rendered', { slug });
  
  return new Response(JSON.stringify({ note, excerpt, html }));
}
```

### Using Standard Utilities

```typescript
import { 
  slugify, 
  getExcerpt, 
  formatDate,
  timeAgo,
  getReadingTime 
} from '@stnd/astro/utils';

// Process a note
const slug = slugify(title);                          // "my-note"
const excerpt = getExcerpt(content, { maxWords: 50 });
const date = formatDate(createdAt, 'dot');            // "25.01.08"
const ago = timeAgo(updatedAt);                       // "2h ago"
const time = getReadingTime(content);                 // "5 minutes"
```

### Using Standard Components

```astro
---
import Base from '@stnd/astro/layouts/Base'
import Backlinks from '@stnd/astro/components/Backlinks'
import ReadingTime from '@stnd/astro/components/ReadingTime'

const { content } = Astro.props;
---

<Base>
  <article class="prose">
    <ReadingTime content={content} />
    <slot />
  </article>
  <Backlinks />
</Base>
```

---

## 💚 Closing Thoughts

Standard Garden is not just a codebase—it's a **statement about what the web should be**.

Every line of code you write is a vote for:
- Beauty over expediency (via Standard Framework)
- Simplicity over feature bloat
- Sustainability over growth-at-all-costs (15KB CSS + 2KB JS!)
- Craft over convenience

When you contribute, you're not just fixing bugs or adding features. You're building on the shoulders of giants:
- **Johannes Gutenberg** (baseline grid, 1455)
- **Aldus Manutius** (optimal line height, 1501)
- **Josef Müller-Brockmann** (Swiss grid systems)
- **Robert Bringhurst** (typographic wisdom)

And bringing their principles to the modern web through **Standard Framework**.

**Document generously. Code thoughtfully. Build beautifully. Use Standard wisely.**

Welcome to the garden. Let's grow something worth keeping. 🌱

---

## 🔗 Essential Links

- **[Standard Framework README](apps/standard/README.md)** - Complete API reference
- **[Standard Website](https://standard.ffp.co)** - Live documentation
- **[Standard GitHub](https://github.com/ZeFish/Standard)** - Source code
- **[Web App README](apps/web/README.md)** - Standard Garden web app docs
- **[ATLAS.md](ATLAS.md)** - Design philosophy

---

*Last Updated: 2025-01-24*  
*Standard Framework Version: 0.18.68*
