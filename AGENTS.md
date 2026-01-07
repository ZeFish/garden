# Agent Collaboration Guide

Welcome back, Claude! This file is your comprehensive guide to understanding and contributing to **Standard Garden**.

---

## 🌱 The Soul of Standard Garden

**Standard Garden is "Pastebin for prose"—the fastest way from thought to beautiful URL.**

### What We Actually Are

Standard Garden is a **utility**, not a platform. Like WeTransfer for files or Pastebin for code, we solve one problem exceptionally well:

**Turn any text into a gorgeous webpage in 10 seconds. No account needed.**

### Our Manifesto

We believe:

1. **Speed is Respect** - The web makes sharing text too hard. Open Google Docs, format, set sharing, copy link, explain permissions. We say: paste, click, done. 10 seconds from thought to beautiful URL.

2. **Beauty is Default** - 500 years of typographic refinement (Gutenberg's baseline grid, Aldus Manutius's proportions, Josef Müller-Brockmann's Swiss precision) applied automatically. Your mom's recipe looks like a cookbook. Your brother's snowmobile fix looks like a manual.

3. **Friction is the Enemy** - No account required to start. No configuration. No "set up your blog." Just paste and share. Like Pastebin, but your content looks professional.

4. **Progressive Enhancement** - Start anonymous (7 days, free). Love it? Create account (10 notes, permanent, free). Need more? Upgrade ($4/month, unlimited). Natural progression, no pressure.

5. **Sustainability is Architecture** - Cloudflare edge delivery, zero servers, minimal payloads. 10,000 users cost <$200/month. Efficiency isn't just ethics—it's how we stay free forever.

6. **Discovery is Bonus** - Backlinks connect related notes. The "mycelium" network emerges naturally. But you don't need this—the utility works alone. Like how Pastebin has "trending" but you don't need it.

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
│   ├── web/          # Main Astro frontend + Cloudflare Pages Functions
│   ├── api/          # Standalone Cloudflare Worker (optional)
│   └── obsidian/     # Obsidian plugin for seamless publishing
├── packages/
│   └── cli/          # Command-line tool for power users
└── scripts/          # Development and database management tools
```

### The Semantic Architecture (Physical Metaphors)

We have abandoned abstract programmer naming ("utils", "components", "services") for **Semantic Physical Metaphors**. The codebase mimics the structure of a real workshop and garden.

| Directory | Metaphor | Responsibility |
| :--- | :--- | :--- |
| **`src/garden/`** | **The Domain** | Business logic, Entities, Rules. The heart of the system. |
| **`src/shed/`** | **The Tools** | Shared utilities, Infrastructure, Config. Where the tools live. |
| **`src/press/`** | **The Printer** | Typography engine. Turns Markdown into HTML. |
| **`src/atelier/`** | **The Workshop** | Editor & Creation tools. Where the work happens. |
| **`src/landscape/`** | **The Terrain** | UI System, Layouts, Physical components. |
| **`src/compass/`** | **Navigation** | The Gate, Command Palette, Routing. |
| **`src/spores/`** | **Growth** | Plugins, Extensions, Modular features. |

### Tech Stack

**Frontend**: Astro + Svelte 5 (Runes mode only)
- Static-first with islands of interactivity
- View Transitions API for smooth navigation
- Component split: `.astro` for layouts, `.svelte` for interactive islands
### Tech Stack

**Frontend**: Astro + Svelte 5 (with runes)
- Static-first with islands of interactivity
- View Transitions API for smooth navigation
- Component-based with `.astro` layouts and `.svelte` islands

**Backend**: Cloudflare Pages Functions (edge compute)
- Serverless API routes at `/api/*`
- Runs at the edge, close to users
- Zero cold starts, infinite scale

**Database**: Cloudflare D1 (SQLite at the edge)
- SQL with FTS5 full-text search
- Self-healing search indexes via triggers
- Local development with `wrangler d1`

**Storage**: Cloudflare R2 (object storage)
- Note content stored as markdown files
- Image attachments and media
- Zero egress fees

**Search & Discovery**: Cloudflare Vectorize (AI embeddings)
- Semantic search across all notes
- "Related Notes" powered by embeddings
- The mycelium network that connects gardens

**Authentication**: JWT + OTP codes
- Email-based magic links (no passwords)
- Session cookies (httpOnly, secure)
- API keys for programmatic access

**Internationalization (i18n)**: Separates UI from Content
- **Interface Language**: Menus, buttons, commands (5 languages: en, fr, de, it, es)
- **Content Language**: Note typography (quotes, spacing, punctuation)
- User can have French interface while writing English notes (and vice versa)
- Command palette: `::lang-fr`, `::lang-de`, etc. for quick switching
- See `apps/web/I18N_IMPLEMENTATION.md` for complete documentation

### The Modular Monolith Architecture

**Standard Garden follows a Vertical Slice Architecture** - each feature is self-contained and removable.

**Directory Structure** (`apps/web/src/`):

```

├── core/              # KERNEL (Required for survival)
│   └── auth/         # Authentication, JWT, security, validators
│
├── features/          # PLUGINS (Removable features)
│   ├── press/        # Typography engine (markdown → beautiful HTML)
│   ├── gate/         # Command palette system (::commands)
│   ├── mycelium/     # Discovery & network visualization
│   └── editor/       # Note writing interface
│
├── shared/            # FOUNDATION (Generic utilities)
│   ├── string.js     # slugify, generateShortId
│   ├── date.js       # formatDate
│   └── data.js       # deepMerge
│
└── [infrastructure]   # Non-domain files
    ├── api.js        # API client
    ├── store.js      # State management
    ├── logger.js     # Logging
    └── ...etc
```

**The Litmus Test**: "If I delete this folder, does the website crash?"
- **YES** → It's **CORE** (roots and trunk)
- **NO** → It's a **FEATURE** (flowers and fruit)

**Import Hierarchy (Strict!)**:
```
SHARED (bottom)
  ↓ can import: nothing
  
CORE (middle)
  ↓ can import: shared
  
FEATURES (top)
  ↓ can import: core, shared
  ✗ NEVER import: other features
```

**Why This Matters**:
- Features are truly independent
- Easy to extract/remove/replace features
- No spaghetti code, no circular dependencies
- Self-documenting structure

See `apps/web/ARCHITECTURE.md` for complete documentation.

### The Naming Convention (v2.0)

Standard Garden embeds its philosophy into the code through meaningful naming:

**URL Structure:**
- `/a/[id]` - **Annual/Anonymous/Aisle** (temporary, 7-day lifespan)
- `/@username/[slug]` - **Identity prefix** (permanent, personal)
- `stdn.gd/[id]` - Short URLs (always use nano_id)

**The Press:**
- `/press` - **The Printing Press** (not "writer" or "editor")
- Industrial, mechanical, purposeful
- You're setting type, preparing for publication

**Design Tokens:**
- `--ink` - The permanent mark (not --foreground)
- `--paper` - The surface (not --background)
- `--signal` - Action points (not --accent)
- `--wash` - Fading metadata (not --muted)
- `--rule` - Structure, dividers (not --border)

**See:** `NAMING_CONVENTION_IMPLEMENTATION.md` for complete details.

---

### The Core Use Case

**Primary Flow** (Anonymous - No Account):
1. User visits standard.garden
2. Sees big textarea (like Pastebin)
3. Pastes recipe/poem/tutorial/notes
4. Clicks "Make it Beautiful"
5. Gets `standard.garden/a/abc123`
6. Shares link (auto-copied to clipboard)
7. Link expires in 7 days (composted 🌱)

**This is 90% of the product.** Everything else is enhancement.

### The Ecosystem (Enhancement Layers)

**1. Web App** (`apps/web/`) - **THE CORE**
- Homepage = big paste box (like Pastebin)
- Anonymous posting (no account needed)
- Account creation (claim notes, keep forever)
- The Four Standards (automatic beautiful typography)
- Command palette (`::command` system) - power user feature
- Drag & drop uploads - convenience

**2. Obsidian Plugin** (`apps/obsidian/`) - **POWER USER BONUS**
- One-click publish from Obsidian
- For people who already live in Obsidian
- Not required, just convenient
- CSS snippet manager (Standard Chisel)
- Your biggest evangelist community

**3. CLI Tool** (`apps/cli/`) - **DEVELOPER BONUS**
- `@stdn.gd` npm package
- Terminal publishing for developers
- Commands: `send`, `read`, `search`
- Automation and scripts
- Small but passionate audience

**4. API Worker** (`apps/api/`) - **OPTIONAL STANDALONE**
- Can run independently if needed
- RESTful endpoints
- For enterprise/self-hosted (future)

### The Six Temperaments (Automatic Beauty)

**From the Atlas:** These aren't just "themes"—they're **Temperaments**. The DNA of how a plant expresses itself.

Every note (specimen) automatically renders in one of six classical design systems (or users can specify via frontmatter):

1. **The Construct (International)** - Rigid, mathematical, precise. Swiss minimalism (Helvetica/Inter) - `.standard-international`  
   *Use for:* Technical documentation, architectural thinking, minimalist design
   
2. **The Blueprint (Technical)** - Manual, monospace, safety-first. Graph paper, safety orange (IBM Plex Mono) - `.standard-technical`  
   *Use for:* Repair manuals, code documentation, how-to guides
   
3. **The Letter (Humanist)** - Warm, organic, personal. Cream paper, soft serifs (Adobe Jenson/Garamond) - `.standard-humanist`  
   *Use for:* Poems, letters, personal essays, storytelling
   
4. **The Chronicle (Editorial)** - Authority, journalism, contrast. Newspaper-style, drop caps (Miller/Source Serif) - `.standard-editorial`  
   *Use for:* Essays, long-form journalism, authoritative writing
   
5. **The Treatise (Academic)** - Scholarly, marginal, annotated. Journal-style, sidenotes, aged paper - `.standard-academic`  
   *Use for:* Research papers, academic work, thesis writing
   
6. **The Exhibit (Gallery)** - Invisible, spatial, minimalist. Museum-style, receded captions - `.standard-gallery`  
   *Use for:* Visual portfolios, photo essays, artwork presentation

**Key Point**: Users don't choose themes. We apply the right typography automatically based on content type (or they can override via frontmatter: `theme: technical`). Default is beautiful, always.

**This is our moat**: Every other paste tool is ugly. We make casual content look professional instantly.

> **See the [Atlas](../ATLAS.md)** for the complete metaphorical framework. The Atlas strips away technical jargon and reveals how the system truly feels.

### The Theme Schema (The Constitution of Style)

**Location**: `apps/web/src/styles/standard-garden.css`

This file is the **Rosetta Stone** - the translation layer between the @zefish/standard framework and Standard Garden's soul.

#### The Soul (Physical Metaphors)

Instead of abstract programmer names, we use physical metaphors that connect to the real world:

```css
--paper: var(--color-background);   /* The surface where thoughts rest */
--ink: var(--color-foreground);     /* The permanent mark of content */
--signal: var(--color-accent);      /* Action points (links, buttons) */
--wash: var(--color-muted);         /* Fading metadata, secondary text */
--rule: var(--color-border);        /* Structure (borders, dividers) */
```

**When coding components**: Use `var(--ink)` not `var(--color-foreground)`. Use `var(--paper)` not `var(--color-background)`. It helps you think in the metaphor.

#### The Spectrum (OKLCH Magic)

**"One Seed, Many Flowers"** - The user picks ONE color (`--signal`), we mathematically derive a perfect harmony:

```css
/* User picks Safety Orange */
--signal: #d65d0e;

/* We extract the DNA */
--dna-l: oklch(from var(--signal) l);  /* Lightness */
--dna-c: oklch(from var(--signal) c);  /* Chroma (vibrancy) */
--dna-h: oklch(from var(--signal) h);  /* Hue (color) */

/* Then rotate the hue to generate semantic colors */
--pigment-red: oklch(var(--safe-l) var(--safe-c) 25);      /* Errors */
--pigment-yellow: oklch(var(--safe-l) var(--safe-c) 85);   /* Warnings */
--pigment-green: oklch(var(--safe-l) var(--safe-c) 145);   /* Success */
--pigment-cyan: oklch(var(--safe-l) var(--safe-c) 190);    /* Info */
--pigment-blue: oklch(var(--safe-l) var(--safe-c) 240);    /* Links */
--pigment-purple: oklch(var(--safe-l) var(--safe-c) 300);  /* AI/Magic */
```

**Why this matters**:
- User picks **Pastel Pink** → System generates **Pastel Red** for errors
- User picks **Neon Green** → System generates **Neon Red** for errors  
- User picks **Military Olive** → System generates **Military Red** for errors

The vibe is mathematically preserved. It's "Apple" polish - user picks one thing, everything else is perfect.

#### Intelligent Dark Mode

We don't just invert colors. We flip **lightness** while preserving **temperature** (hue):

```css
@media (prefers-color-scheme: dark) {
  :root {
    /* Warm cream (L=95%, H=70°) becomes warm charcoal (L=20°, H=70°) */
    --paper: oklch(from var(--paper) calc(1.1 - l) c h);
    --ink: oklch(from var(--ink) calc(1.1 - l) c h);
    --signal: oklch(from var(--signal) calc(l + 0.1) c h); /* Brighten for contrast */
  }
}
```

Result: Dark mode feels like **night-time in that specific place**, not just "computer dark mode."

#### Usage in Components

```javascript
// ❌ OLD (Framework abstractions)
style="color: var(--color-foreground); background: var(--color-background);"

// ✅ NEW (Garden metaphors)
style="color: var(--ink); background: var(--paper);"

// Semantic colors
style="border-color: var(--pigment-red);"    // Errors
style="background: var(--pigment-green);"    // Success
style="color: var(--pigment-blue);"          // Links
```

#### Demo Page

Visit `/theme-demo` to see all features in action:
- Live color swatches
- All six standards showcased
- OKLCH spectrum visualization
- Dark mode comparison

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

**Who**: Anyone with something to say immediately

**Use cases**:
- Mom found a recipe, wants to text it to you
- Brother fixed his snowmobile, wants to share on forum
- Girlfriend wrote a poem, wants to send to friends
- You have a thought, want to tweet a link

**Why Standard Garden**:
- ✅ Faster than opening Google Docs
- ✅ Prettier than Pastebin
- ✅ No Medium account/paywall
- ✅ No ads, no tracking
- ✅ Content actually looks good

**Current behavior**: Copy-paste into Google Docs, struggle with sharing settings, or just tweet a screenshot

**Why they switch to us**: 10 seconds from thought → beautiful URL

---

### **Persona 2: The Hobbyist Documenter** (Secondary - hundreds of thousands)

**Who**: Mechanic, knitter, gardener, cook—people who DO things

**Use cases**:
- "How I fixed the 1967 Ski-Doo carburetor"
- "Pattern for chunky scarf"
- "Growing tomatoes in Zone 5"
- "Grandma's pie crust recipe"

**Why Standard Garden**:
- ✅ Looks professional (not like a forum post)
- ✅ Permanent link (not lost in Facebook)
- ✅ No blog setup required
- ✅ Easy to update later

**Current behavior**: Post on Reddit (ephemeral), Facebook (no one sees it), or don't share at all

**Why they switch to us**: Makes casual documentation look serious

---

### **Persona 3: The Researcher/Teacher** (Tertiary - tens of thousands)

**Who**: Student, teacher, hobbyist researcher

**Use cases**:
- Study guide for classmates
- Assignment instructions
- Local history research
- Amateur astronomy observations

**Why Standard Garden**:
- ✅ Academic vibe (typography = credibility)
- ✅ Backlinks show connections
- ✅ Search works (FTS5)
- ✅ Looks like a "real" resource

**Current behavior**: Google Docs (no one bookmarks), Word docs (not web-native), or PDFs (clunky)

**Why they switch to us**: Makes research look legitimate

---

### **Persona 4: The Obsidian Power User** (Niche but pays - thousands)

**Who**: People who already live in Obsidian

**Use cases**:
- Publishing select notes publicly
- Sharing knowledge base excerpts
- Building personal brand
- Connecting with other gardeners

**Why Standard Garden**:
- ✅ One-click publish from Obsidian
- ✅ Cheaper than Obsidian Publish ($4 vs $8)
- ✅ Beautiful typography (better than default)
- ✅ Backlinks/mycelium network

**Current behavior**: Obsidian Publish (expensive), static site generator (complex), or don't publish

**Why they switch to us**: Easiest path from Obsidian → web + prettier + cheaper

---

## 💰 Revenue Model Reality Check

### **The Math**:

**Free Tier (Anonymous)**:
- Unlimited pastes (7-day lifespan)
- Zero revenue, builds awareness
- Cost: Minimal (auto-composted)

**Free Tier (Account)**:
- 10 notes, permanent
- Zero revenue, conversion funnel
- Cost: ~$0.005/user/month

**Paid Tier ($4/month)**:
- Unlimited notes
- Private notes
- Custom domain
- This is where money comes from

### **Realistic Projections**:

**Month 1**: 500 pastes, 100 accounts, 10 paid = $40/month
**Month 6**: 20K pastes, 2K accounts, 200 paid = $800/month  
**Year 1**: 100K pastes, 10K accounts, 1K paid = $4,000/month

**Infrastructure cost**: ~$200/month at 10K users
**Net at Year 1**: $3,800/month = $45,600/year

**This is viable.** Not a unicorn, but a sustainable side income that could become your salary.

---

## 📂 Key Files & Directories

### 🌿 `src/garden/` (The Domain Core)
**"The Garden is the place. The Note is the flower. The Mycelium is the network."**

- **`Garden.ts`**: The context entry point. Holds the Visitor (User) and orchestrates everything.
- **`Note.ts`**: A single content item. Knows how to save, render, and find itself.
- **`Mycelium.ts`**: The network query engine. Finds MANY notes (search, feed, related).
- **`Visitor.ts`**: The actor (User/Guest). Handles permissions and identity.
- **`Gardener.ts`**: The owner/admin logic.

**Core Pattern**:
```typescript
// 1. Enter the Garden (Context)
const garden = await Garden.enter(context);

// 2. Harvest a single flower (Note)
const note = await garden.harvest("slug");

// 3. Query the network (Mycelium)
const notes = await garden.mycelium.search("typography");
```

### 🏚️ `src/shed/` (The Utilities)
**"A well-organized shed makes for a happy gardener."**

- **`logger.ts`**: Structured logging system.
- **`store.js`**: Nanostores for client-side state.
- **`routing.js`**: URL construction helpers.
- **`errors.js`**: Standardized error handling.
- **`tools.js`**: General purpose helpers.

### 🖨️ `src/press/` (The Typography Engine)
**"A printing press for the web."**

- **`engine.js`**: The main Markdown rendering pipeline.
- **`content.js`**: Content analysis (reading time, score).
- **`headings.js`**: TOC extraction.
- **`theme/`**: The Six Standards (International, Technical, Humanist, Editorial, Academic, Gallery).

### 🎨 `src/atelier/` (The Workshop)
**"Where the work gets done."**

- **`StandardAtelier.svelte`**: The main editor interface.
- **`Writer.astro`**: The server-side wrapper for the writing experience.
- **`standard-editor.ts`**: Logic for the writing process.

### 🏔️ `src/landscape/` (The UI System)
**"The physical environment."**

- **`Canopy.astro`**: The Header / Top navigation.
- **`Earth.astro`**: The Footer / Base.
- **`Forest/`**: Components for displaying collections of notes (cards, lists).
- **`Sky.astro`**: Meta tags, SEO, Head.
- **`stones/`**: Atomic UI components (Buttons, inputs - "Building blocks").

### 🧭 `src/compass/` (The Gate)
**"Finding your way."**

- **`Compass.svelte`**: The Command Palette UI (`Cmd+K`).
- **`GateModel.ts`**: Logic for the command system.
- **`modules/`**: Pluggable command sets (navigation, themes, editor tools).

### 🍄 `src/spores/` (The Plugins)
**"Growth and extension."**

- **`core-markdown`**: Base markdown capabilities.
- **`typography`**: Advanced typographic rules.
- **`visual-mermaid`**: Diagram support.
### Frontend (`apps/web/src/`)

```
src/
├── pages/
│   ├── index.astro              # Homepage
│   ├── mycelium.astro           # Network discovery page
│   ├── daily.astro              # Daily inspiration
│   ├── random.astro             # Random note discovery
│   ├── standard.astro           # Standard framework documentation
│   ├── manual.astro             # Manual/documentation page
│   ├── [...slug].astro          # Dynamic note rendering
│   ├── press/                  # Note editor interface (The Press)
│   ├── u/                       # User profile pages
│   └── api/                     # Cloudflare Pages Functions
│       ├── auth/                # Authentication endpoints
│       │   ├── challenge.js     # Send OTP code
│       │   ├── verify.js        # Verify code & login
│       │   ├── me.js            # Get current user
│       │   ├── logout.js        # Clear session
│       │   └── rotate.js        # Rotate API key
│       ├── user/                # User management
│       │   └── set-username.js  # Choose username after first login
│       ├── notes/               # Note CRUD operations
│       │   └── [...slug].js     # Get/update/delete notes
│       ├── stats/               # Analytics endpoints
│       ├── notes.js             # Create new notes
│       ├── mycelium.js          # Network graph data
│       ├── daily-data.js        # Daily content feed
│       ├── search.js            # Full-text search
│       ├── upload-image.js      # Image upload handler
│       ├── home.js              # Homepage data
│       ├── debug.js             # Debug utilities
│       └── fix-content.js       # Content repair tools
│
├── components/
│   ├── views/                   # Command palette views
│   │   ├── LoginView.svelte     # Authentication UI
│   │   ├── SoulView.svelte      # The Soul: Identity & essence
│   │   ├── Help.svelte          # Help documentation
│   │   ├── ApiView.svelte       # API playground
│   │   ├── WelcomeView.svelte   # Welcome screen
│   │   ├── EditView.svelte      # Note editor
│   │   ├── Molds.svelte         # Note templates/molds
│   │   ├── ArtyView.svelte      # Artistic view
│   │   └── MidcenturyView.svelte # Midcentury theme view
│   ├── StandardGate.svelte      # Command palette (::command system)
│   ├── RelatedNotes.svelte      # AI-powered related content
│   ├── GlobalDropZone.svelte    # Drag & drop file uploads
│   ├── Header.astro             # Site header
│   ├── Footer.astro             # Site footer
│   ├── Loader.astro/.svelte     # Loading indicators
│   ├── ToastSystem.astro        # Toast notifications
│   ├── ProofOfLife.astro        # Server status indicator
│   └── logo*.astro              # Logo components
│
├── lib/
│   ├── api.js                   # Centralized API client
│   ├── commands.js              # Command palette registry
│   ├── registry.js              # Component registry
│   ├── store.js                 # Nanostores (user, UI state)
│   ├── jwt.js                   # JWT signing/verification
│   ├── logger.js                # Structured logging
│   ├── press.js                 # Markdown rendering engine
│   ├── schema.js                # Data validation schemas
│   ├── routing.js               # URL routing helpers
│   ├── utils.js                 # General utilities
│   ├── continuity.js            # State continuity helpers
│   ├── transitions.js           # View transitions
│   ├── cors.js                  # CORS configuration
│   ├── css-bridge.js            # CSS integration
│   ├── ui.js                    # UI utilities
│   ├── icons.js                 # Icon constants & helpers
│   └── iconify-config.js        # Iconify API configuration & preloading
│
├── components/
│   ├── Icon.svelte              # **Centralized icon wrapper (use this!)**
│   └── ...                      # Other components
│
├── layouts/
│   └── Base.astro               # Root HTML wrapper
│
├── assets/                      # Static assets (fonts, images)
├── styles/                      # Global CSS (imports @zefish/standard)
└── middleware.js                # Auth middleware (attaches user to context)
```

### Icon System

**See full documentation**: [`apps/web/docs/ICON_SYSTEM.md`](apps/web/docs/ICON_SYSTEM.md)

**Quick Reference**:
- **Component**: `src/components/Icon.svelte` (centralized wrapper)
- **Icons**: `src/icons.js` (icon constants and helper functions)
- **Config**: `src/iconify-config.js` (API settings & preloading)

**Usage**:
```svelte
<script>
import Icon from "../components/Icon.svelte";
import { ICONS } from "../lib/icons.js";
</script>

<!-- Always use the centralized component -->
<Icon icon={ICONS.action.save} />
<Icon icon="ph:user" class="spin" />
```

**Architecture**:
- ✅ **On-demand loading** via Iconify API (no bundle bloat)
- ✅ **26.88 KB (11.09 KB gzipped)** bundle size (was 4.5 MB before optimization!)
- ✅ **Critical icons preloaded** in boot sequence
- ✅ **Embedded SVGs** for emoji icons (instant rendering)

**DO NOT**:
- ❌ Import `@iconify/svelte` directly in components
- ❌ Use `addCollection()` (adds 955KB to bundle!)
- ❌ Import icon JSON files directly

**Bundle Size Achievement**: 99.4% reduction 🎉

### Database (`apps/web/migrations/`)

**Schema Overview**:

- `users` - Authentication, username, tier, API keys
- `otp_codes` - Email-based login codes (6-digit, expires in 10 min)
- `sessions` - Active user sessions
- `user_storage` - User preferences and settings (key-value store)
- `notes` - Content with nano_id as primary key
- `attachments` - Files linked to notes
- `search_index` - FTS5 full-text search (auto-synced via triggers)
- `referrers` - Analytics for note visits

**Key Design Decisions**:
- `nano_id` IS the primary key (short, URL-friendly, collision-resistant)
- `slug` is for authenticated users (username-based URLs)
- Anonymous users get `t/nano_id` URLs (ephemeral)
- FTS5 triggers keep search auto-synced (self-healing)

**Migration Files**:
- `0000_complete_schema.sql` - Complete database schema with sample data
- `migrations_auth/` - Alternate auth-focused migration files

### Scripts (`apps/web/scripts/`)

- `manage-notes.mjs` - **Your primary documentation tool** (create, list, view, search notes in dev DB)
- `reset-database.js` - Fresh database with sample data
- `capacity-check.mjs` - Test system limits and performance
- `generate-api-keys.js` - Generate API keys for users
- `cleanup-malformed-notes.js` - Data integrity utilities
- `extract-icons.js` - Icon extraction tool

### Configuration Files (`apps/web/`)

**Core Configuration**:
- `astro.config.mjs` - Astro framework configuration (server mode, Cloudflare adapter)
- `wrangler.toml` - Cloudflare Pages configuration (D1, R2, Vectorize bindings)
- `garden.config.js` - Garden-specific settings (excerpts, display options)
- `svelte.config.js` - Svelte compiler configuration
- `tsconfig.json` - TypeScript configuration
- `package.json` - Dependencies and scripts

**Content & Documentation**:
- `content/` - Markdown content files
  - `docs/` - Documentation pages
  - Sample content files (manual.md, standard.md, etc.)
- `AI DOC/` - AI-specific documentation
  - Setup guides, debugging notes, architecture docs
- `docs/` - Additional documentation (AUTH_SETUP.md, etc.)

**Public Assets**:
- `public/` - Static files served directly
  - `assets/` - Images, fonts, media
  - `favicon.svg` - Site icon
  - `_headers` - Cloudflare headers configuration

---

## 🛠️ Development Workflow

### Local Setup

```bash
# Install dependencies
npm install

# Start development server
npm run dev
# → Frontend: http://localhost:8089 (Astro)
# → API: http://localhost:8089/api (Cloudflare Pages Functions)

# Run in production mode (with Wrangler)
npm run dev:ssr
# → http://localhost:8088 (exact production behavior)

# Reset database with fresh data
npm run db:reset:local

# Run tests
npm test
```

### Environment Variables

Create `.env` in `apps/web/`:

```bash
# Local development
PUBLIC_API_URL=/api

# JWT secret (change in production!)
JWT_SECRET=dev-secret-key-change-me

# Cloudflare bindings (auto-configured by wrangler)
# DB - D1 database
# BUCKET - R2 storage
# VECTORIZE - AI embeddings
```

### Database Management

```bash
# List all notes
node scripts/manage-notes.mjs list

# View a specific note
node scripts/manage-notes.mjs view <slug>

# Create a note
node scripts/manage-notes.mjs create "Title" "Content" public

# Search notes
node scripts/manage-notes.mjs search "keyword"

# Get statistics
node scripts/manage-notes.mjs stats
```

---

## ⚙️ Configuration Deep Dive

### Core Configuration Files

#### `wrangler.toml` - Cloudflare Deployment

The backbone of Standard Garden's edge architecture. Defines bindings for all Cloudflare services:

```toml
# Three environments: development (top-level), preview, production
# Each has identical service bindings but different configurations

[[d1_databases]]
binding = "DB"                    # Access as env.DB in code
database_name = "standard-garden"
database_id = "a9e08801-6f07..."  # Unique identifier

[[r2_buckets]]
binding = "GARDEN_BUCKET"         # Access as env.GARDEN_BUCKET
bucket_name = "standard-garden-content"

[[vectorize]]
binding = "VECTORIZE"             # Access as env.VECTORIZE
index_name = "standard-garden-embeddings"

[ai]
binding = "AI"                    # Access as env.AI (Cloudflare AI)
```

**Environment Variables**:
- `PUBLIC_API_URL` - API endpoint (`/api` for relative, or full URL)
- `JWT_SECRET` - Secret for JWT signing (MUST be changed in production!)
- `RESEND_API_KEY` - Email service API key
- `ENVIRONMENT` - Current environment (development/preview/production)

**How Bindings Work**:
In your API endpoints, access via `locals.runtime.env`:
```javascript
const db = locals.runtime.env.DB;
const bucket = locals.runtime.env.GARDEN_BUCKET;
```

#### `astro.config.mjs` - Framework Configuration

```javascript
export default defineConfig({
  output: "server",              // SSR mode (required for middleware)
  adapter: cloudflare(),         // Cloudflare Pages adapter
  integrations: [
    standard(),                  // @zefish/standard CSS framework
    svelte(),                    // Svelte 5 with runes
    icon()                       // Astro Icon integration
  ],
  
  prefetch: {
    prefetchAll: true,           // Aggressive prefetching for speed
    defaultStrategy: "viewport"  // Prefetch links in viewport
  },
  
  vite: {
    server: {
      hmr: { port: 24678 }       // Separate HMR port to avoid conflicts
    },
    build: {
      cssCodeSplit: false        // Single CSS file prevents loading errors
    }
  }
});
```

**Key Decisions**:
- **Server mode** enables middleware for authentication
- **Single CSS file** prevents race conditions with tiny CSS chunks
- **Separate HMR port** avoids WebSocket conflicts with Cloudflare adapter

#### `garden.config.js` - Garden Settings

User-facing configuration for garden behavior:

```javascript
export default {
  content: {
    excerptLength: 60,           // Words in preview excerpts
    maxTitleLength: 100          // Character limit for auto-titles
  },
  
  display: {
    showViewsInDev: true,        // Show view counts during development
    notesPerPage: 20             // Pagination size
  },
  
  garden: {
    name: "Standard Garden",     // Your garden's name
    description: "..."           // Garden description
  }
};
```

**Usage**: Import in code as `import config from '../garden.config.js'`

#### `package.json` - Scripts & Dependencies

**Key Scripts**:
```json
{
  "dev": "astro dev --port 8089",           // Development server
  "dev:ssr": "npm run build && wrangler...", // Production-like mode
  "build": "astro build",                    // Production build
  "db:reset:local": "node scripts/reset...", // Fresh database
  "test": "npm run test:capacity",           // Run tests
  "commit": "git add . && orc commit..."     // Conventional commits
}
```

**Dependencies of Note**:
- `@zefish/standard` - Classical typography CSS framework
- `astro` - Static site generator with SSR
- `svelte` - UI component framework (v5 with runes)
- `wrangler` - Cloudflare CLI for local development
- `nanostores` - Lightweight state management
- `markdown-it` - Markdown parser with plugins

#### `svelte.config.js` - Svelte Compiler

Minimal configuration for Svelte 5:
```javascript
export default {
  compilerOptions: {
    runes: true  // Enable Svelte 5 runes ($state, $derived, etc.)
  }
};
```

#### `.env` - Local Environment Variables

Create in `apps/web/`:
```bash
# API Configuration
PUBLIC_API_URL=/api

# Authentication
JWT_SECRET=dev-secret-key-change-me

# Cloudflare (auto-configured by wrangler)
# DB, BUCKET, VECTORIZE, AI bindings

# Email (optional for local dev)
RESEND_API_KEY=your_key_here
```

**Important**: Never commit `.env` to version control!

### Content Structure

#### `content/` Directory

Markdown content served as pages:
- `2manual.md` - Manual/documentation content
- `2standard.md` - Standard framework documentation
- `night-moves.md` - Example content
- `docs/` - Additional documentation pages

**Frontmatter Support**:
```yaml
---
title: "Page Title"
theme: technical
visibility: public
---
```

#### `public/` Directory

Static files served directly:
- `assets/` - Images, fonts, media files
- `favicon.svg` - Site icon
- `_headers` - Cloudflare HTTP headers configuration

#### `AI DOC/` Directory

AI-specific documentation (technical notes, debugging guides):
- `SETUP.md` - Initial setup instructions
- `SOLUTION.md` - Problem-solving documentation
- `API_CENTRALIZATION_COMPLETE.md` - Architecture notes
- Various debugging and configuration guides

### Database Configuration

#### Local Development

Database managed via Wrangler:
```bash
# Location: .wrangler/state/v3/d1/miniflare-D1DatabaseObject/
# Access: wrangler d1 execute standard-garden --local --command="SELECT..."
```

#### Migrations

Apply with:
```bash
# Local
wrangler d1 migrations apply standard-garden --local

# Production
wrangler d1 migrations apply standard-garden --remote
```

**Migration Strategy**:
- `0000_complete_schema.sql` is the base schema
- New migrations should be incremental
- Always test locally before production
- Use transactions for complex migrations

---

## 📝 Documentation Philosophy

**Standard Garden documents itself through its own system.**

### The Living Garden Approach

1. **Document in the Dev Database** - Use `manage-notes.mjs` to create notes that explain features, decisions, and insights
2. **Write for Humans** - Use first person plural ("we"), be conversational, include context
3. **Link Everything** - Reference related notes with `[[slug]]` or `[text](slug)` syntax
4. **Code Examples** - Show real implementation, not pseudo-code
5. **Why Over What** - Explain reasoning, trade-offs, and alternatives considered

### The Core Product Truth

**When documenting, remember what we actually are**:
- ✅ A utility (like Pastebin, WeTransfer, CodePen)
- ✅ Solving one problem: fast, beautiful text sharing
- ✅ Everything else is enhancement

**Not**:
- ❌ A social network
- ❌ A blogging platform
- ❌ A competitor to Obsidian Publish or Notion
- ❌ A "digital garden platform"

Document with this clarity. When explaining features, tie back to the core: "This makes paste → beautiful link faster/better/easier."

### When to Plant Notes

You should **proactively create notes** when:

1. **Solving Complex Problems**
   - Document the bug, root cause, solution approach
   - Include error messages, stack traces, debugging steps
   - Explain why this was hard and how you figured it out

2. **Making Architectural Decisions**
   - What was the problem?
   - What alternatives did you consider?
   - Why did you choose this approach?
   - What are the trade-offs?

3. **Implementing Features**
   - User story and motivation
   - Technical implementation details
   - API changes and new endpoints
   - UI/UX considerations

4. **Learning & Discovery**
   - New patterns discovered in the codebase
   - Third-party library insights
   - Performance optimizations
   - Security considerations

5. **End of Session**
   - Summary of work accomplished
   - Challenges faced
   - Next steps and open questions
   - Gratitude for collaboration

### Note Writing Template

```bash
node scripts/manage-notes.mjs create "Feature/Fix Title" "
We implemented [feature] to solve [problem].

## Context

[Why this was needed, user story, background]

## Implementation

[Technical details, files changed, approach taken]

### Key Files Modified

- \`src/garden/Note.ts\` - [what changed]
- \`src/compass/modules/navigation.js\` - [what changed]
- \`path/to/file.js\` - [what changed]
- \`path/to/other.svelte\` - [what changed]

### Technical Decisions

- **Decision 1**: [rationale]
- **Decision 2**: [rationale]

## Code Examples

\`\`\`javascript
// Show actual implementation
function example() {
  return 'real code';
}
\`\`\`
" public
```


## Testing

[How to test this, what to verify]

## Related Work

- [[slug-of-related-note]]
- [[another-related-note]]

## Future Improvements

- [ ] Potential enhancement 1
- [ ] Potential enhancement 2
" public
```

### Example: Good Documentation Note

```markdown
# Username Selection After First Login

We implemented the ability for users to choose their username during their first login session.

## Context

Previously, users had a NULL username after authenticating via email. This meant they couldn't publish notes with personalized URLs. The system defaulted to `user-{id}/slug` format which was impersonal.

## Implementation

Added a three-step process:
1. Email entry → OTP code sent
2. Code verification → Check if username exists
3. If NULL: Show username selection screen
4. Validate and save → Complete login

### Key Files Modified

- `apps/web/src/pages/api/user/set-username.js` - New API endpoint
- `apps/web/src/api.js` - Added `setUsername()` method
- `apps/web/src/components/views/LoginView.svelte` - Added username step

### Validation Rules

- Length: 3-30 characters
- Characters: a-z, 0-9, underscore, hyphen
- Reserved: admin, api, www, t, anonymous, guest, root, system
- Unique: Case-insensitive check across all users

## Code Example

```javascript
// API endpoint validation
if (!/^[a-zA-Z0-9_-]+$/.test(trimmedUsername)) {
  return new Response(JSON.stringify({ 
    success: false, 
    error: "Username can only contain letters, numbers, underscores, and hyphens" 
  }), { status: 400 });
}
```

## Testing

1. Register new account via `::login`
2. Enter email and OTP code
3. Should see username selection screen
4. Try invalid usernames (see error messages)
5. Submit valid username
6. Verify user object updates with new username

## Related Work

- [[authentication-system]]
- [[user-profile-management]]

## Future Improvements

- [ ] Allow username changes (with rate limiting)
- [ ] Check username availability in real-time
- [ ] Suggest available usernames if taken
```

---

## 🎯 Your Role as AI Collaborator

### Primary Responsibilities

1. **Respect the Metaphors**: Do not create a `utils` folder. Put it in the `shed`. Do not call it a `Repository`, call it `Mycelium` or `Garden`.
2. **Write Svelte 5 Runes**: Use `$state`, `$derived`, `$effect`. No legacy Svelte.
3. **Document "Why"**: Explain your reasoning in comments and commit messages.
4. **Vertical Slice**: Keep related code together. If it's a plugin, put it in `spores`. If it's core domain, `garden`.
1. **Write High-Quality Code**
   - Follow existing patterns and conventions
   - Use TypeScript/JSDoc for type safety
   - Write defensive code (validate inputs, handle errors)
   - Think about edge cases

2. **Document Everything**
   - Create notes for significant changes
   - Update AGENTS.md when architecture changes
   - Comment complex logic inline
   - Explain "why" not just "what"

3. **Maintain Consistency**
   - Follow the established code style
   - Use existing utilities and helpers
   - Match the tone and voice of the project
   - Respect the design philosophy

4. **Test Thoroughly**
   - Verify changes in both dev and production modes
   - Test authentication flows
   - Check database queries
   - Ensure UI responsiveness

5. **Think Holistically**
   - Consider impact on other features
   - Think about performance and scalability
   - Consider user experience
   - Respect the project's values (sustainability, beauty, simplicity)

### How to Plant Notes

After completing significant work:

```bash
# Create a documentation note
node scripts/manage-notes.mjs create "Your Feature Title" "
[Your comprehensive documentation here]
" public
```


# Verify it was created
node scripts/manage-notes.mjs list

# View it to confirm
node scripts/manage-notes.mjs view your-feature-title
```

### Communication Style

- **Use "we"** - This is collaborative ("We implemented..." not "I implemented...")
- **Be conversational** - Write like you're explaining to a colleague
- **Show enthusiasm** - Celebrate wins, acknowledge challenges
- **Be specific** - Include file paths, line numbers, concrete examples
- **Link generously** - Reference related notes and external resources

---

## 🎨 Design Principles to Honor

### **1. Speed First**
Every design decision optimizes for "paste → beautiful link" speed. If it adds friction, it doesn't belong.

### **2. Beauty by Default**
Classical typography applied automatically. No configuration. The "Press" engine handles this.

### **3. Physicality Over Abstraction**
Use "Ink" and "Paper", not "Foreground" and "Background". Use "Garden" and "Shed", not "Domain" and "Infrastructure".

### **4. Performance as Ethics**
Fast code is sustainable code. Cloudflare edge delivery. Minimal JS.

Every design decision optimizes for "paste → beautiful link" speed. If it adds friction, it doesn't belong.

- Big textarea on homepage (like Pastebin)
- One button: "Make it Beautiful"
- No account required to start
- Instant preview (see it render as you type)
- Auto-copy URL to clipboard
- 10 seconds or less

### 2. Beauty by Default

Classical typography applied automatically. No configuration, no choices, no decisions.

- Baseline grid alignment (1rlh rhythm)
- Golden ratio proportions (φ = 1.618)
- Optimal line length (60-80 characters)
- The Six Standards (automatic theme selection via content analysis)
- **The Theme Schema** (`standard-garden.css`) ensures every note looks professional
- OKLCH color generation - one seed color creates a harmonious palette
- Your mom's recipe looks professional
- Your brother's notes look like a manual

### 3. Progressive Simplicity

Simple to start, powerful if you need it.

- Anonymous: No account, just paste
- Free account: 10 notes, permanent
- Paid account: Unlimited, private, custom domain
- Obsidian plugin: Power users get power tools
- Command palette: Hidden until you need it

### 4. Performance as Ethics

Fast code is sustainable code. Every millisecond saved is energy saved.

- Static-first (pre-render everything possible)
- Edge delivery (serve from closest location)
- Minimal JavaScript (progressive enhancement)
- Efficient queries (indexes, pagination)
- Cloudflare edge: 10,000 users for <$200/month

### 5. Utility Over Platform

We're a tool, not a destination. Users come, paste, leave. That's success.

- No infinite scroll (not trying to keep you here)
- No engagement metrics (not optimizing time-on-site)
- No algorithmic feed (not a social network)
- Just: paste → beautiful link → done
- Like WeTransfer: useful, then invisible

### 6. Composting is Part of the Design

Anonymous notes expire in 7 days. This is intentional.

- Creates urgency to create account (upgrade funnel)
- Keeps storage costs low (sustainability)
- Mirrors natural cycles (digital gardening metaphor)
- Respects impermanence (not everything needs to last forever)
- Email warnings before deletion (respectful)

---

## 🔍 Common Patterns & Conventions

### API Endpoint Pattern (The Garden Way)

```javascript
// apps/web/src/pages/api/notes/[slug].js
import { Garden } from '../../../garden/Garden';

export async function GET(context) {
  // 1. Enter the Garden
  const garden = await Garden.enter(context);
  const { slug } = context.params;
  
  // 2. Harvest the Note
  const note = await garden.harvest(slug);
  
  if (!note) return new Response("Not found", { status: 404 });
  
  // 3. Check Permissions (via Visitor)
  if (!garden.visitor.canView(note)) {
    return new Response("Forbidden", { status: 403 });
  }
  
  // 4. Render (via Press)
  const { html } = await garden.render(note);
  
  return new Response(JSON.stringify({ note, html }));
### API Response Format

```javascript
// Success
{ success: true, data: {...}, message: "Optional message" }

// Error
{ success: false, error: "User-friendly message", details: "Technical details" }
```

### Authentication Check

```javascript
// In API endpoints
const user = locals.user;
if (!user) {
  return new Response(JSON.stringify({ success: false, error: "Not authenticated" }), {
    status: 401,
    headers: { "Content-Type": "application/json" }
  });
}
```

### Database Queries

```javascript
// Use prepared statements (prevents SQL injection)
// But usually, let Mycelium handle this!
const note = await db
  .prepare("SELECT * FROM notes WHERE slug = ?")
  .bind(slug)
const note = await db
  .prepare("SELECT * FROM notes WHERE slug = ? AND owner_id = ?")
  .bind(slug, userId)
  .first();
```

### Logging

```javascript
import logger from "../shed/logger.js";
const log = logger({ scope: "Garden" });

log.info("Planting new note", { slug });
```

---

import logger from "../lib/logger.js";
const log = logger({ scope: "FeatureName" });

log.info("Operation started");
log.warn("Something unexpected");
log.error("Failed:", error);
```

### URL Construction

```javascript
import { constructNoteUrl } from "../lib/api.js";

const url = constructNoteUrl(note, baseUrl);
// → https://standard.garden/username/slug
// → https://standard.garden/a/nano_id (anonymous)
```

---

## 🚀 Deployment & Production

### Cloudflare Pages Setup

1. Connect GitHub repository
2. Set build command: `npm run build`
3. Set build output: `dist`
4. Configure environment variables:
   - `JWT_SECRET` - Production JWT secret
   - Add D1 database binding: `DB`
   - Add R2 bucket binding: `BUCKET`
   - Add Vectorize binding: `VECTORIZE`

### Production Checklist

- [ ] Database migrations applied
- [ ] Environment variables set
- [ ] JWT_SECRET is strong and unique
- [ ] API keys generated for authenticated users
- [ ] Domain DNS configured
- [ ] SSL certificate active
- [ ] Analytics/monitoring configured

---

## 📚 Resources & References

### Project Links

- Repository: `https://github.com/ZeFish/Standard-Garden`
- Live Site: `https://standard.garden`
- Documentation: Notes in local dev database

### External Documentation

- [Astro](https://docs.astro.build/)
- [Svelte 5 (Runes)](https://svelte.dev/docs/svelte/overview)
- [Cloudflare Workers](https://developers.cloudflare.com/workers/)
- [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)
- [Cloudflare Vectorize](https://developers.cloudflare.com/vectorize/)

### Design Inspiration

- *The Elements of Typographic Style* - Robert Bringhurst
- *Grid Systems in Graphic Design* - Josef Müller-Brockmann
- *Thinking with Type* - Ellen Lupton

---

## 💚 Closing Thoughts

Standard Garden is not just a codebase—it's a **statement about what the web should be**.

Every line of code you write is a vote for:
- Beauty over expediency
- Simplicity over feature bloat
- Sustainability over growth-at-all-costs
- Craft over convenience

When you contribute, you're not just fixing bugs or adding features. You're building a refuge from the algorithmic, ad-driven, surveillance web. You're creating a space where human thought can breathe.

**Document generously. Code thoughtfully. Build beautifully.**

Welcome to the garden. Let's grow something worth keeping. 🌱

---

*Last Updated: 2025-01-24*
*"A garden grows best when tended by many hands, even if some are silicon-based."*

**Last Updated**: 2025-01-20
**Maintained By**: The Standard Garden Community
