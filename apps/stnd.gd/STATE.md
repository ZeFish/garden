# Standard Garden — State of the Project
> Last updated: 2026-06-11 (post-audit, Horizon 0 security pass). Previous full read: 2026-05-24.
> This is the "you are here" marker. Read this before touching any code.
> Companion note: « Standard — Audit global et feuille de route » (Atelier vault) — the master roadmap.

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
| \`billing\` | Stripe subscriptions: createCheckoutSession/createPortalSession actions + /api/webhooks/stripe (tier flips) | Built 2026-06-11 — needs Stripe keys (docs/stripe-setup.md) |
| \`moderator\` | Moderator panel actions (::moderator launcher view) — admin/moderator gated | Reactivated 2026-06-11 (was \`_moderator\`) |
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
| \`_domain-extended\` | Custom domain + email features | Perennial tier + billing complete |

(\`_moderator\` → \`moderator\` on 2026-06-11. \`_graft\` → \`graft\` and \`_graft-cite\` → \`graft-cite\` on 2026-06-12 — stale \`@/client/urls\` imports fixed; ::cite + selection toolbar live, documented in the Guide.)

### UX pass (2026-06-12)
- First signup → \`::api\` view opens automatically (the key IS the dashboard)
- "Sign in" button in header when logged out (UserAvatar else-branch)
- **Living commands**: any inline \`::command\` in docs/notes opens the Gate pre-filled (boot.js \`decorateLauncherTriggers\` + \`data-launcher-prompt\`)
- Obsidian: "Unpublish current note" command; frontmatter stamp simplified to \`url_public\` only (legacy \`published\` still read, cleaned on republish)

---

## Data Layer

| Layer | Tech | Status |
|---|---|---|
| Database | Cloudflare D1 | 8 migrations applied. Schema in \`/src/migrations/\` |
| Object storage | Cloudflare R2 | Note attachments + CDN assets |
| Vectors | Cloudflare Vectorize | Wired in Mycelium.ts — verify binding is active in wrangler.toml |
| AI | OpenRouter via \`@stnd/ai\` + Anthropic direct (\`/api/ai/theme\`, Haiku) | Theme generation live, rate-limited 10/min/user |
| Auth | \`@stnd/account\` (better-auth): email OTP, Google OAuth | Working. Passkey table exists (migrations 0006/0007) — feature state unknown |
| Rate limiting | D1 \`rate_limits\` table (migration 0008) + \`modules/api/rate-limit.ts\` | ai/theme 10/min, publish 60/min, attachment 30/min — fail-open |
| Compost | Standalone cron Worker \`workers/compost/\` (04:00 UTC daily) | Code ready — deploy with \`wrangler deploy\` from that dir |
| Secrets | \`.dev.vars\` (local) + \`wrangler secret put\` (prod) | ⚠️ Old values compromised in git history — see \`docs/secret-rotation.md\` |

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
- [x] **Perennial billing ($4/mo)** — \`modules/billing/\` built 2026-06-11: Checkout + Customer Portal actions, signature-verified webhook (the only place tier flips), pricing page wired. Ships safely unconfigured (503/clear errors). **To activate:** create the Stripe product + set keys — \`docs/stripe-setup.md\`
- [x] **Compost cron job** — \`workers/compost/\` written 2026-06-11; deploy it (\`wrangler deploy\` from that dir), then verify with \`wrangler tail standard-garden-compost\`
- [ ] **Custom domains** — \`_domain-extended\` has get/set actions + verification tokens written; missing: Host-header routing middleware, DNS TXT verification flow, Cloudflare custom-hostname provisioning. Gate on billing being live.
- [x] **Passkeys** — fully implemented (better-auth passkey plugin in \`@stnd/account\`, login UI with device-aware suggestion flow). Needs one manual FaceID/TouchID test on a real device to call done.
- [ ] **\`stnd.build\` landing page** — framework's public face, completion state unclear
- [ ] **Graft toolbar** — disabled
- [ ] **Profile auto-cluster** — AI topic grouping on /@username page
- [x] **Obsidian plugin publish flow** — verified end-to-end June 2026 (plugin refactored, mobile-safe, AI theme generation wired)
- [x] **Profile note (root note)** — built & live 2026-06-15. The note with `permalink: "/"` (slug `""`) is the user's garden home: frontmatter cascades garden-wide design defaults (`Note.loadProfileDefaults`), body renders as the account page at `/@user` (`routes/@[username].astro`). `Note.resolveFrontmatterSlug` (`permalink` > `slug`, allows `""`) honored by publish + `Note.create` + `Note.update` (slug move + frontmatter visibility), so it works from Obsidian AND the web writer. Schema: `packages/utils/profile-schema.js`. **Pending:** role #3 (garden-wide `​```css` blocks, sanitized + origin-isolated — the security piece). **Follow-ups:** DELETE of root note (no body → permalink ignored), writer URL stale after slug move (needs redirect), cascade does a DB query per render (cache on `Author`), profile note must be `visibility: public`. See README §"The Profile Note".

### Security (Horizon 0 — 2026-06-11)
- [x] Secrets removed from \`wrangler.toml\` → \`.dev.vars\` (local) — **rotation still TODO**, see \`docs/secret-rotation.md\`
- [x] Rate limiting on costly endpoints (ai/theme, publish, attachment) — apply migration 0008
- [x] 200MB upload cap on attachments
- [ ] Rotate the 4 compromised secrets (Resend, Google, JWT, better-auth) — user action, runbook ready
- [ ] Deploy compost worker + apply migration 0008 remote
- [x] \`deploy:prod\` ambiguity resolved — worker "garden" (top-level) is the only one that exists = production; dead \`[env.production]\`/\`[env.preview]\` blocks removed from wrangler.toml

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

### Theme sync — chantier outillé, PARKED (2026-06-16)
Web canon (`packages/themes/<t>/tokens.yaml` → `_tokens.generated.scss`) vs Francis's hand-maintained vault snippets (`Kernel/Themes/*.md`, ```css applied on top by the plugin) have drifted. **The old "tokens.yaml canonical, vault = downstream, generate the vault" plan was WRONG** — drift is bidirectional and the vault often LEADS. Direction now: **consolidate theme by theme** + check compatibility, via the new tool `packages/themes/tools/theme-consolidate.mjs`. Three drift types (value / name-drift / font-resolution). Full record + 12-theme map + paper pilot: vault note « Standard — Theme Sync (chantier) » and the `profile-note-and-theme-sync` memory. Parked until stnd.gd is finalized.

### Reste à faire (audit 2026-06-16)
Verified-against-code backlog lives in the vault: « Standard Garden — Reste à faire (audit 2026-06-16) ». Headlines: finish the profile note (cache the per-render cascade, writer redirect on slug-move, root-note DELETE blocked by empty-slug guard, role #3 CSS blocks); moderator panel 3 stub actions; custom domains (gated on billing); ops to ship (rotate secrets, deploy compost, remote migrations 0008/0009, Stripe keys, passkey device test); no automated tests.

### Portfolio-on-garden + plugin UX (2026-06-16, shipped to repo — needs deploy + plugin rebuild)
francisfontaine.com is served by the garden (custom-domain home renders the owner's root note in place). Profile note's frontmatter = garden-wide defaults (theme + tokens cascade to every note via `[...slug].astro`'s `cascadedTheme`); the root note's ```css block = the owner's CSS, injected only on isolated origins (role-#3-lite); `garden-layout: false` drops the platform chrome. Wikilink pipe parsing fixed (`Note.parseWikiLinkToken` was reversed). **Plugin (`apps/stnd-obsidian`):** account connect from the plugin (`/connect-obsidian` page → `obsidian://standard-connect`, no copy-paste key); bulk-publish progress modal (`SyncProgressModal`); publish-status "magic" icon (`src/features/publish-status/`, 5 states by `garden_url`). All in the vault hub `st-tasks.md`.

