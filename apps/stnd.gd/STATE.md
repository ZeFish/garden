# Standard Garden — State of the Project
> Last updated: 2026-05-24. Written from a full read of the codebase and the vault.
> This is the "you are here" marker. Read this before touching any code.

---

## What This Is (The One-Paragraph Version)

Standard Garden is a publishing utility — "Pastebin for Prose." Drop any text, get a beautiful URL in 10 seconds. No account needed. Built on the \`@stnd\` framework (your own Astro integration layer), deployed on Cloudflare Workers + D1 + R2. The philosophy: beauty is default, friction is the enemy, AI connects ideas instead of generating them, and sustainability is baked into the architecture.

---

## The Two Tracks

| Track | What it is | Location | Public face |
|---|---|---|---|
| **\`@stnd\` Framework** | A reusable Astro framework — module system, typography engine, design tokens, utilities. Independent infrastructure. | \`/packages/\` | \`stnd.build\` |
| **Standard Garden** | The product built on \`@stnd\` — the publishing platform, the garden itself | \`/apps/stnd.gd/\` + \`/apps/stnd-obsidian/\` | \`standard.garden\` |

When you sit down to work, know which track you are on. Progress on one is not progress on the other.

---

## \`@stnd\` Framework — Package Status

| Package | Layer | Status |
|---|---|---|
| \`@stnd/log\` | SHARED | Stable |
| \`@stnd/utils\` | SHARED | Stable — 80+ pure functions |
| \`@stnd/styles\` | SHARED | Stable — SCSS: reset → variables → tokens → typography → grid → rhythm → prose |
| \`@stnd/fonts\` | SHARED | Stable |
| \`@stnd/themes\` | SHARED | Stable — six temperaments as CSS |
| \`@stnd/server\` | CORE | Stable — auth, CORS, errors, i18n, StandardModel, StandardRoot |
| \`@stnd/core\` | CORE | Stable — Astro integration orchestrator |
| \`@stnd/modules\` | CORE | Stable — module loader, virtual modules, Hook component |
| \`@stnd/press\` | FEATURE | Stable — markdown engine, typography transforms, DOCX/PDF→MD |
| \`@stnd/client\` | FEATURE | Stable — shortcuts, gestures, clipboard, nanostores, e-ink detection |
| \`@stnd/ui\` | FEATURE | Stable — Astro + Svelte 5 components |
| \`@stnd/layout\` | FEATURE | Stable — Base, Meta, Encrypted layouts |
| \`@stnd/launcher\` | FEATURE | Stable — command palette engine |
| \`@stnd/cloudflare\` | FEATURE | Stable — image optimization, Pages Functions |
| \`@stnd/ai\` | FEATURE | Stable — OpenRouter integration |
| \`@stnd/lab\` | DEV | Stable — live CSS token inspector |
| \`@stnd/cli\` | APP | Verify — \`stnd\` CLI for terminal publishing |

**Open questions on framework track:**
- Is \`stnd.build\` landing page complete?
- Are these packages published to npm or workspace-only?

---

## Standard Garden App — Module Status

### Active Modules

| Module | What it does | Status |
|---|---|---|
| \`core\` | Spine. Domain models, base layouts, middleware, routes: /, /@username, /mycelium, /pricing, /daily, /random | Solid |
| \`note\` | Dynamic note viewer \`/[...slug]\` — rendering, TOC, backlinks, related | Functional |
| \`editor\` | Writer interface \`/writer/[...slug]\`, GlobalDropZone, DesignControls | Functional |
| \`launcher\` | Command palette — ::share, ::api, ::welcome, ::help, ::moderator, ::first-time + navigation/colormodes/languages/notes/system/debug/sharing actions | Rich, functional |
| \`upload-system\` | Global drag-and-drop upload, R2 attachment actions | Functional |
| \`export\` | Download .md / .txt, ZIP with attachments, full garden ZIP. Commands: ::export, ::export-with-attachments, ::export-my-garden | Functional |
| \`raw\` | Raw markdown viewer at \`/[...slug]/raw\`. Command: ::raw | Functional |
| \`continuity\` | Last-visited page tracking + /resume endpoint. Command: ::resume | Functional |
| \`manual\` | In-app documentation at /manual | Exists — verify completeness |
| \`api\` | /api/og.png, /api/me, /api/publish/[slug], /api/publish/attachment, /api/users/[id]/custom.css | Functional |
| \`cdn\` | CDN proxy at /cdn/[...path] | Functional |
| \`user-feed\` | RSS/Atom feeds at /feed/@[username] | Functional |
| \`static\` | Static content pages | Functional |
| \`writer-toolbar\` | Toolbar injected into editor | Functional |

### Disabled Modules (\`_\` prefix = dormant, not broken)

| Module | What it does | Unlock when |
|---|---|---|
| \`_graft\` | Floating selection toolbar — shows graft actions on text select | UX is stable |
| \`_graft-cite\` | Creates new note with wikilink citation to current note (::cite) | After _graft |
| \`_domain-extended\` | Custom domain + email features | Perennial tier + billing complete |
| \`_moderator\` | Moderator panel (accessible via ::moderator in launcher) | Before public launch |

---

## Data Layer

| Layer | Tech | Status |
|---|---|---|
| Database | Cloudflare D1 | 8 migrations applied. Schema in \`/src/migrations/\` |
| Object storage | Cloudflare R2 | Note attachments + CDN assets |
| Vectors | Cloudflare Vectorize | Wired in Mycelium.ts — verify binding is active in wrangler.toml |
| AI | OpenRouter via \`@stnd/ai\` | Package exists — verify active use |
| Auth | JWT + sessions, email OTP | Working. Passkey columns exist (migrations 0006/0007) — feature state unknown |

---

## Domain Models

| Model | Role |
|---|---|
| \`Root\` | Cloudflare environment container — holds DB, R2, Vectorize bindings |
| \`User\` | Authenticated or anonymous. Has tier (free/perennial), role, preferences, api_key_hash |
| \`Author\` | Public identity — username, profile, custom domain |
| \`Note\` | Core atom. Has nano_id, slug, visibility, theme, style tokens, lang, expires_at, content_score |
| \`Garden\` | A user's collection of notes |
| \`Mycelium\` | Network service — backlinks (SQL) + related notes (Vectorize embeddings) |

---

## The Six Temperaments

| Name | Persona | Aesthetic |
|---|---|---|
| Construct (International) | The Architect | Swiss grid, Inter, mathematical |
| Blueprint (Technical) | The Mechanic | Monospace, IBM Plex Mono, safety orange |
| Letter (Humanist) | The Weaver | Warm, serif, cream paper |
| Chronicle (Editorial) | The Writer | Newspaper, drop caps, authority |
| Treatise (Academic) | The Scholar | Journal style, sidenotes, KaTeX, Mermaid |
| Exhibit (Gallery) | The Curator | Museum style, masonry/horizontal scroll |

---

## Business Logic — Built vs. Missing

### Built
- [x] Anonymous note creation (no account required)
- [x] 7-day expiry for anonymous notes — \`expires_at\` in schema
- [x] Slug generation from title (Title = ID, idempotent)
- [x] Visibility: public / unlisted / private
- [x] User accounts (email OTP)
- [x] API key auth (hashed)
- [x] Note ownership + permissions
- [x] Backlinks (SQL)
- [x] Related notes (Mycelium — Vectorize)
- [x] Export (markdown, ZIP, full garden)
- [x] RSS feeds per user
- [x] OG image generation
- [x] Dynamic theme CSS endpoint
- [x] CDN proxy
- [x] In-app manual / documentation

### Missing
- [ ] **Perennial billing (/mo)** — Stripe integration. Not started.
- [ ] **Compost cron job** — schema has \`expires_at\`, but is there a scheduled Worker actually running?
- [ ] **Custom domains** — \`_domain-extended\` is disabled
- [ ] **Passkeys** — columns in DB, feature state unknown
- [ ] **\`stnd.build\` landing page** — framework's public face, completion state unclear
- [ ] **Graft toolbar** — disabled
- [ ] **Profile auto-cluster** — AI topic grouping on /@username page
- [ ] **Obsidian plugin publish flow** — CSS injection works; verify publish-to-garden end-to-end

---

## What 80% Done Actually Means

The pipeline is solid: write markdown → parse frontmatter → apply temperament → render HTML → serve from edge.

**The 20% is the door:**
1. Polished anonymous homepage (paste → URL, the first 10 seconds)
2. Perennial billing (Stripe)
3. Custom domains
4. \`stnd.build\` framework landing page
5. Obsidian plugin publish flow verified end-to-end

---

## Immediate Next Actions (Ordered by Impact)

**1. Verify the core loop as a stranger**
Open standard.garden with no session. Paste text. Get a URL. That is the product. Confirm it works cleanly.

**2. Brain dump undocumented decisions**
Add a section below called \`## Brain Dump\` and write everything that is in your head but not in this file — implementation decisions, half-finished things, things you know are broken, workarounds.

**3. Pick one item from the 20%**
The anonymous homepage flow is the lowest-effort, highest-visibility item. Start there.

---

## What NOT to Work On Right Now

- Telegram bot, email gateway, iOS Share Sheet — Phase 3
- AI auto-cluster profiles — Phase 3
- New temperament themes — let users build via CSS
- A rich text editor — you are not building Notion
- Generative AI writing — that is the anti-mission

---

## Brain Dump

_Append undocumented implementation details here._

