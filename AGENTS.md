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

---

## 📝 Documentation Philosophy

**Standard Garden documents itself through its own system.**

### The Living Garden Approach

1. **Document in the Dev Database** - Use `manage-notes.mjs` to create notes that explain features, decisions, and insights
2. **Write for Humans** - Use first person plural ("we"), be conversational, include context
3. **Link Everything** - Reference related notes with `[[slug]]` or `[text](slug)` syntax
4. **Code Examples** - Show real implementation, not pseudo-code
5. **Why Over What** - Explain reasoning, trade-offs, and alternatives considered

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

---

## 🎯 Your Role as AI Collaborator

### Primary Responsibilities

1. **Respect the Metaphors**: Do not create a `utils` folder. Put it in the `shed`. Do not call it a `Repository`, call it `Mycelium` or `Garden`.
2. **Write Svelte 5 Runes**: Use `$state`, `$derived`, `$effect`. No legacy Svelte.
3. **Document "Why"**: Explain your reasoning in comments and commit messages.
4. **Vertical Slice**: Keep related code together. If it's a plugin, put it in `spores`. If it's core domain, `garden`.

### How to Plant Notes

After completing significant work:

```bash
# Create a documentation note
node scripts/manage-notes.mjs create "Your Feature Title" "
[Your comprehensive documentation here]
" public
```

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
}
```

### Database Queries

```javascript
// Use prepared statements (prevents SQL injection)
// But usually, let Mycelium handle this!
const note = await db
  .prepare("SELECT * FROM notes WHERE slug = ?")
  .bind(slug)
  .first();
```

### Logging

```javascript
import logger from "../shed/logger.js";
const log = logger({ scope: "Garden" });

log.info("Planting new note", { slug });
```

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
