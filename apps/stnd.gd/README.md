---
title: Garden
aliases: []
created: 2026-06-20 12:22
modified: 2026-10-05 03:30
last_audited: 2026-07-06
audit_interval_days: 90
next_audit: 2026-10-04
audit_priority: 4
maturity: tree
mode: read
publish: false
status: active
tags:
  - projet
  - stnd
  - garden
theme: maker
type: project
visibility: private
---

# The Garden

> **The expression. Where the Vault becomes public — beautifully.**

**Pastebin for Prose.** The fastest way from thought to a beautiful URL — paste any text (or a roll of photos), get a gorgeous page in ~10 seconds, no account needed. The **publication** of the Standard ecosystem: built on `@stnd/*` ([packages/README.md](../../packages/README.md)), fed by the Vault ([vault/README.md](../../vault/README.md)), served from the Cloudflare edge. The concept rests on *File over Web* — everything is defined inside the user’s vault, shaped by the Standard.

> A utility, not a platform — like WeTransfer for files. Nature at its best: the organized
> chaos — everything can change, anything can happen, the garden can be messy. Beliefs:
> **speed is respect · beauty is default · friction is the enemy · sustainable by
> architecture** (10k users for <$200/mo). The file stays yours; the Garden just shows it
> well, then gets out of the way. Lives at **standard.garden**. The bridges that carry the
> Vault to the Garden: `garden-obsidian` (Obsidian plugin) and `garden-mac`.

## Agent quick context (start here)

Use this section as the fast onboarding layer before touching code.

### 1. Product in one line

`stnd.gd` is the production Garden app: paste/publish notes, render beautifully, manage ownership/visibility, and serve at edge scale.

### 2. Where to work (first map)

| Need | Go first |
| :--- | :--- |
| Core domain logic (notes, users, permissions) | `modules/core/` |
| Publish-date liveness (`publish:` true/false/date) | `modules/core/models/publish.ts` — the ONE gate; see [publish-date scheduling](#publish-date-scheduling-isPublishLive) below |
| Editor experience | `modules/editor/` |
| Note rendering routes | `modules/note/` |
| Search / relation features (Mycelium, related) | `modules/*` + Vectorize integrations in core models/routes |
| Vault-sourced articles RSS feed (`/rss.xml`) | `modules/rss/` — reads the local vault via `@stnd/loader-vault`, independent of the D1-backed `/feed/@username` in `modules/user-feed/` |
| Read-only Garden MCP & `llms.txt` | `modules/mcp/` — `/mcp`, `/@[username]/mcp`, `/llms.txt`, `/@[username]/llms.txt` |
| Static assets and edge static config | `public/` |
| Scheduled cleanup jobs | `workers/compost/` |
| Minimal Astro-required wiring | `src/` (keep thin) |

### 3. High-risk zones (read before edits)

1. Note visibility and ownership logic (public/unlisted/private).
2. Publish-date liveness (`modules/core/models/publish.ts`, `User.canView`) — see below.
3. Profile-note behavior (`permalink: "/"`) and slug resolution.
4. Destructive flows (unpublish/delete, storage cleanup, compost worker).
5. Auth/billing edge wiring (session assumptions, Stripe/webhook flows).

### Publish-date scheduling (`isPublishLive`)

`modules/core/models/publish.ts` is the single place that decides whether a note's `publish:` frontmatter value means "live right now." It replaces what used to be duplicated, inconsistent checks scattered across the app — most notably a copy-pasted SQL `CASE` expression that Author.ts's own comment admitted was "duplicated rather than imported" because importing it from Note.ts would have been circular (fixed by extracting the shared logic to a dependency-free file both can import), and an ad hoc inline date comparison in the vault-articles RSS builder (`modules/rss/lib/build-feed.js`).

**The three input cases** (`isPublishLive(publish, now?)`):
- `false` / missing / `null` / empty string / any unparseable value → **not live** (a warning is logged for the unparseable case, the build never crashes over it)
- `true` → **live** immediately, no scheduling
- a date string → **live** once that calendar date has arrived, compared by calendar date only (no time-of-day precision — a note goes live at the start of its `publish` date, not a specific hour)

**This fixes the "future date publishes immediately" bug**: previously, any non-empty `publish` value (including a future date) was treated as live by every call site — a note scheduled for next month was reachable, in the RSS feed, and in listings the moment it synced. `isPublishLive` is now the only function permitted to answer that question, used by:
- `User.canView()` — gates public/unlisted notes for anyone who isn't the note's owner. **The owner can still open a scheduled note's own URL to preview/manage it before its date** (this is intentional, not a bug — see the comment at the call site); only other visitors get the same wall a private note gives them.
- `gardenIsLiveExpr()` (SQL equivalent, same file) — appended to every D1 query that powers a public listing or feed (`Note.feed`/`browse`/`search`/related-notes, `Author.getPublicNotes`).
- `modules/rss/`'s `isFeedArticle()` (vault-sourced feed).

**A behavior change worth knowing**: because `publish:` absence now also means "not live" (previously it had no effect at all — only `visibility` gated reachability), any public/unlisted note with no `publish:` frontmatter key is now unreachable to non-owners until one is added. This is a deliberate, confirmed decision — Standard Garden currently has zero external users (pure dogfooding), so the blast radius is Francis's own test/seed content, not real users. Existing sample/seed notes without a `publish:` key will need one (`true` for "no schedule, just live") to stay publicly reachable.

### 4. Local commands (daily use)

```bash
pnpm install
pnpm dev               # Astro dev server (port 8089)
pnpm dev:all           # Astro + Wrangler SSR context
pnpm build             # production build validation
pnpm check             # CI-safe build validation (forces local Cloudflare bindings during prerender)
pnpm db:reset:local    # reset local D1
```

### 5. Guardrails for agents

- Keep committed docs/code in English.
- Prefer edits inside `modules/`; keep `src/` minimal.
- Do not add backward-compat shims.
- Update this README when behavior, architecture, or ops change.
- Treat edge/data changes as production-sensitive (D1/R2/Vectorize/Workers).

## Where it’s at — now

**~85% done — the core loop is solid and in production** (write -> parse frontmatter -> temperament -> HTML -> edge). The code is clean (approx. 3 TODO/FIXME total). **21 modules, all active** (`domain-extended` was reactivated — see Custom domains below), **10 migrations** (0000-0009). **Automated tests are running in Vitest for core/domain slices (`modules/core/models` and `modules/domain-extended`).** (First production version deployed on 2026-06-23).

Working today:

- Anonymous notes (no account, 7-day expiry) · accounts (email OTP, Google) · API keys.
- Note ownership + visibility (public / unlisted / private — **default private**).
- Backlinks (SQL) + related notes (**Mycelium** — Vectorize embeddings).
- **Ask Garden (RAG / Discussion)** — semantic discussion over your notes via Cloudflare Workers AI (`llama-3.1-8b-instruct`) and Vectorize.
- **The profile note** — the root note (`permalink: "/"`) is the garden’s home (frontmatter
  cascades garden-wide design, body renders at `/@user`). Live since 2026-06-15.
- **Custom-domain home** — dogfood `francisfontaine.com` renders the owner’s garden in place.
- Export (md / ZIP / whole garden via `::export-my-garden`) · RSS per garden · OG images · dynamic theme CSS · CDN.
- **Read-only Garden MCP & `llms.txt`** (`modules/mcp/`) — `/mcp`, `/@[username]/mcp`, `/llms.txt`, and `/@[username]/llms.txt` (`list_notes`, `search_notes`, `read_note`, `list_links`), strictly excluding private/password-protected notes.
- **Public Service Status** (`/status`) — live operational status for D1, R2, Vectorize, Hyphe AI, and aggregate public metrics.
- **Essential / Power User Guide** (`modules/guide/`) — unified documentation with sidebar depth toggle (`localStorage`) and architecture diagrams.
- **Privacy & Safety Controls** — account-level `garden-hyphe` opt-out, global `HYPHE_DISABLED` kill switch, orphaned-asset quota exclusion (`StorageQuota`), and updated `/privacy` + `/terms` (Law 25 / GDPR, DMCA, 90-day shutdown pledge).
- **Vault articles RSS feed** (`modules/rss/`, `/rss.xml`) — statically prerendered feed of Francis's own vault-authored articles (`vault/Atelier/Articles/`, tagged `article`, `visibility: public`, past `publish` date), sourced directly from the vault via `@stnd/loader-vault` rather than the D1 `notes` collection. Distinct from the per-user `/feed/@username` above.
- **The Obsidian bridge** (`garden-obsidian`) — account connect from the plugin,
  bulk-publish progress modal, the *“magic”* status icon.
- **Billing** configured and operational (Stripe - Checkout + Portal + signed webhook; configured with price `price_1TlLadL6cyLS8r6dTMZ3rewZ` on 2026-06-23).

The remaining ~20% is **the door** (anonymous homepage polish — the first 10 seconds), the profile note’s security role, and production ops. See *What’s next*.

## How we got here — history

Built on `@stnd/core`. The profile-note model shipped 2026-06-15; custom-domain dogfood followed. The Obsidian plugin was reframed as **two products under the Standard umbrella** — *Atelier* (local studio: themes, snippets, writing — no account, works offline) and *Garden* (the web bridge: account, publish, sync). Recent sessions hardened the vertical rhythm (robust to empty `<div>`s), revived dead launcher commands (manifest `launcher:` key was unread → migrated to `hooks["launcher:action"]`), added account-connect from the plugin, the magic status icon, the bulk-publish progress modal, code syntax-highlighting in reading view, and scroll-only header reveal. The note route was slimmed further: the `::download` button now lives in its own `download` module (not inside `note`, since it's opt-in content syntax rather than core note chrome — same reasoning that already gave `password-gate` its own module), and `[...slug].astro` no longer imports `password-gate` at all — it calls a new `runPipeline()` (alongside the existing `runHook()`, both in `@stnd/core`'s `virtual:stnd/hooks`) under a generic `note:render` hook, which `password-gate` registers to override rendering for locked notes. The route only knows "some module may want to override this note's rendering," never which one — any future gate-like module (paywall, region-lock) can register the same hook without the route changing. Launcher login reliability was hardened by making account-level `::login` view registration collision-safe (`override: true`) so app-specific login views do not break global launcher click handling. The stnd.gd footer brand column now explicitly renders `Garden` via `modules/core/layouts/Footer.astro` (`<StandardFooter title="Garden">`) instead of inheriting broader config naming. The homepage writer now uses full available width (`--line-width: 100%`) so the editor surface spans the browser layout without changing editor-route behavior. Guide routing/linking was normalized: the index now uses `/guide/*` canonical links, legacy `/docs/*` URLs are redirected to current guide permalinks, and guide loaders now target the default structured sections (`1-philosophy`, `2-getting-started`, `3-protocols`) instead of the narrative `1-chapters` content set.

## What’s next — open

## Editor
- [x] Remove the title field… not used anymore and it conflict the note that have one inside. (Removed 2026-07-29 — title is already derived from frontmatter/first-heading in `Note.create`/`Note.update`; the standalone textarea in `Writer.astro` was redundant and visually conflicted with notes that already open on an H1.)

### Profile note

- [x] **Role #3 — garden-wide `​```css` blocks.** Gated on origin isolation → ships *with*
  custom domains: free CSS only on a custom domain / dedicated subdomain; the shared origin   `standard.garden/@user` keeps sanitized tokens only (arbitrary CSS is an attack surface).
- [x] **`/profile` stable link** (`modules/core/routes/profile.astro`) — always resolves to *your own* canonical profile, regardless of which domain you're currently on. Authenticated → redirects to the verified custom domain root if set, else `/@username`; unauthenticated → `/`. Mirrors the exact same field checks already used by `@[username].astro`'s custom-domain redirect. Useful precisely because a custom-domain owner (e.g. `francisfontaine.com`) has no obvious "my profile" URL of their own to bookmark on `standard.garden`.
- [ ] **`garden-launcher: false`** — a new profile-note frontmatter key (same family as `garden-brand`/`mycelium` in `packages/utils/profile-schema.js`) so an owner can opt their garden out of the Launcher entirely. Motivating case: `francisfontaine.com` (custom-domain dogfood) shouldn't expose the Cmd/Ctrl+K command palette to visitors. Needs the flag threaded from profile defaults into whatever decides whether `<Hook zone="stnd:client">` mounts `@stnd/launcher/Launcher.svelte` (currently unconditional — see `packages/modules/launcher/index.module.js` + `packages/layout/Base.astro`/`StndInit.astro`). [priority:: 3] [token_scale:: 3] [created:: 2026-07-29] [area:: app] *(Ticket : [[Tickets/T46 - Frontmatter garden-launcher false sur Domaine Personnalise|T46]])*

### User dashboard — manage own notes

- [x] A garden-facing way to see and manage own published notes (list, visibility toggle, delete, jump to edit) without going through Obsidian. Built on top of the existing owner self-view on `/@username` (already listed every visibility + had bulk multi-select delete) rather than a parallel dashboard:
  - `Note.browse()` (`modules/core/models/Note.ts`) gained `search` + `{notes, total, hasMore}` pagination, mirroring `feed()`.
  - New `listMyNotes` action (`modules/core/models/actions.ts`) — hard-scopes `ownerId` to the caller's own id server-side, never from client input.
  - New shared kebab menu `modules/core/ui/NoteActions.svelte` (Edit / Change visibility / Delete) — lives in `core` since `note` and `launcher` are sibling feature modules and can't cross-import (dependency-cruiser `no-cross-module-imports`). Wired into `Note.card.astro` on the owner's own cards.
  - New Launcher view `::my-notes` (`modules/launcher/views/MyNotesView.svelte`, `requireAuth` not `requireRole` — any tier) — full search + Prev/Next pagination table, reachable via Cmd/Ctrl+K from anywhere.
  - Verified: `pnpm --filter stnd-gd build` passes (incl. dependency-cruiser boundaries), full Vitest suite passes (31/31, incl. new coverage for `Note.browse` search/pagination and `listMyNotes` auth + ownerId scoping). Live-tested in-browser: kebab renders and opens without navigating away (the `.note-title a::after` stretched-link z-index fix works), visibility change persisted correctly in D1 and reflected on reload. Delete and the `::my-notes` Launcher view are implemented and build-verified but weren't live-clicked end-to-end — the local dev server's Vite HMR WebSocket was unreachable from the browser sandbox this session, which intermittently breaks client-island hydration (`Hook.svelte`/`GlobalDropZone.svelte`, unrelated to this feature — reproduced on the plain homepage too) and killed the session on a dev-server restart. Worth a follow-up manual click-test of Delete + `::my-notes` when convenient.

### Moderator panel (`ModeratorView.svelte`)

- [x] Notes view — search, pagination, view/delete (backed by `modules/moderator/actions.ts` `getModeratorNotes`/`deleteNoteModerator`).
- [x] User management — search, pagination, tier/role change, ban/unban (`getModeratorUsers`/`updateUserTier`/`updateUserRole`/`banUser`, admin-gated where needed).
- [x] Activity log — merged recent users + notes timeline (`getModeratorUsers`/`getModeratorNotes` merge, no dedicated action yet).
- [x] No more *”coming soon”* stubs — all three tabs render real data. (Verified already implemented 2026-07-29; checkboxes were stale.)

### Custom domains (`domain-extended`) — gated on billing

- [x] Real ownership verification — `verifyCustomDomain` performs an actual DNS-over-HTTPS TXT lookup against `stnd-verify.<domain>` in production (dev mode skips, matching local-testing needs).
- [x] **Cloudflare for SaaS** (custom-hostname API) — `setCustomDomain`/`removeCustomDomain` call the real Cloudflare `custom_hostnames` API (rolls back the DB write if Cloudflare provisioning fails).
- [x] `domain-extended` is active — no `status: "disabled"` in its manifest, loads like any other module; 9 passing tests in `__tests__/domain.test.ts` cover auth, paid-tier gating, DNS verification, and Cloudflare provisioning/rollback. (Verified already implemented 2026-07-29; checkboxes were stale.)

### Ops to ship

- [x] Deploy the compost worker (`wrangler deploy` from `workers/compost/`, then `wrangler tail`). (Deployed on 2026-06-23).
- [x] Apply remote migrations **0008** (rate_limits) + **0009** (seed_showcase). (Verified on 2026-06-23).
- [x] **Stripe** — create the product + set keys (`docs/stripe-setup.md`) to activate billing. (Configured on 2026-06-23).
- [ ] **Passkeys** — one FaceID/TouchID test on a real device (code complete in `@stnd/account`). [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T47 - Validation Passkeys FaceID TouchID sur Appareil Reel|T47]])*

### The door (the 20% — visibility)

- [x] QA the anonymous **paste → URL** home as a stranger with no session (the first 10 seconds). Verified 2026-07-29 in a fresh browser tab against local dev: homepage embeds the writer directly ("No account required..."), typing + Plant → `createNote` returns 200 with no auth prompt, redirects client-side to `/a/<nanoId>?welcome=true`, note renders instantly with the H1-derived title. No console errors, no friction found.
- [ ] `stnd.build` landing page — the framework’s public face (separate track). [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T60 - Landing Page Publique du Framework stnd build|T60]])*

### Quality / debt

- [x] **Tests** — covered in `modules/core/models/__tests__/models.test.ts`: slug resolution (`Note.resolveFrontmatterSlug`), note permissions (`canView`/`canEdit`/`canDelete`/`assert`), and profile-defaults cascade (`ThemeResolver`).
- [x] `content.config.ts` — `r2Loader` is a real S3-client loader against the R2 bucket (`ListObjectsV2`/`GetObjectCommand`, parses frontmatter, falls back to local `./content` glob only when credentials are missing). Not a placeholder.
- [x] `pnpm test` passes cleanly (24 tests / 2 files, no resolution errors) — the `@stnd/account/models/User.js` mismatch is gone. (Verified already fixed 2026-07-29; checkboxes were stale.)
- [ ] Update packages after reviewing changelogs. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T59 - Revue des Mises a Jour des Dependances Packages|T59]])*

### Plugin UX (Atelier / Garden)

- [x] Group the 10 flat settings tabs into **Atelier / Garden** families; move inline nav
  styles to a class; visual separator between the two.
- [x] Enrich the connected-account card and user avatar menu with real server stats (last sync, views, storage quota gauge and notes count). *(Ticket : [[Tickets/T16 - Menu Avatar Jauge des Quotas de Stockage|T16]])*
- [x] Magic-icon sub-item: a modal when publishing without the right key. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T48 - Plugin Obsidian Emplacement Icone Statut et Modal Cle Manquante|T48]])*
- [x] The magic icon that acts as a status, could be nice to have a dropdown for its use in the parameters,… Hide - Tab bar - Status bar. That way user can have it either very accessible or following the obsidian interface philosophy [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T48 - Plugin Obsidian Emplacement Icone Statut et Modal Cle Manquante|T48]])*
- [x] Verify the selection action manifest key isn’t dead (same cause as the old `launcher:` bug). Confirmed: `cite` registers under `hooks["selection:action"]` (loader only reads `def.hooks`), and `SelectionToolbar.svelte` reads `extensions["selection:action"]`. *"Quote Selection"* does fire.
- [x] Open UX question (not a bug): the *"Quote Selection"* toolbar fires too often — restrict it to trigger only on selections inside `.prose` content, not on system buttons/menus. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T49 - Toolbar Quote Selection Restreinte au Contenu Prose|T49]])*
- [x] Editor floating selection bar should offer bold/italic/etc formatting options. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T50 - Editeur Barre Flottante Formatage Gras Italique Lien|T50]])*

### Bulk publish — *“upload my whole photo portfolio with confidence”*

Driving criterion = **confidence**: see it progress · re-run without re-uploading everything · *know* nothing is missing.

- [x] **Image dedup** by content hash (CDN URL = hash) — fast re-sync, quota preserved. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T51 - Bulk Publish Resilient Dedup Hash Throttle et Reconciliation|T51]])*
- [x] **Throttle** aware of rate limits (publish 60/min, attachments 30/min) + retry/backoff on 429. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T51 - Bulk Publish Resilient Dedup Hash Throttle et Reconciliation|T51]])*
- [x] **Resumption** — skip notes whose content hash hasn’t changed. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T51 - Bulk Publish Resilient Dedup Hash Throttle et Reconciliation|T51]])*
- [x] **Post-sync reconciliation** — diff vault ↔ garden (*“487 notes + 2310 images online, 0 missing”*). [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T51 - Bulk Publish Resilient Dedup Hash Throttle et Reconciliation|T51]])*

### Misc

- [x] Remove image-zoom on mobile [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T52 - Desactivation Image Zoom sur Mobile|T52]])*
- [x] support `==highlight==` [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T53 - Support Syntaxe Surlignage Highlight dans le Press|T53]])*
- [x] power-user “space → next media / screen separation” syntax [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T54 - Syntaxe Power User Transitions Ecran et Medias|T54]])*
- [ ] a *“Bear”*-like theme (software look). [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T55 - Nouveau Theme Style Bear Apparence Logicielle|T55]])*
- [ ] About the editor, since we are vertically sliced, it might be a good idea to disable as many module as needed to have the currently mvp. We could simplify our life to only publish from obsidian for now. So we might just put the editor down for a moment. we allow anonymous import and obsidian thats it, once its verified, bring back edit mode (wich I guess wont take too long) [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T57 - Simplification MVP Focus Publication Obsidian et Pause Editeur Web|T57]])*
- [x] List and audit all the module in the project to see if everything follow the rules. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T56 - Audit Architectural Conformite Modules Standard|T56]])*
- [x] Isn’t there a plan to code the necessary code for garden sass domain name from cloudflare? *(Déjà implémenté dans `modules/domain-extended` via l'API Cloudflare for SaaS Custom Hostnames — voir ligne 157)*
- [ ] Confirm the paid plan, what is it… can be fuck cheap to give a chance at the community.. this strategy can be made in function to raise the price if needed. But the idea here to be able to survive from it at some point, Living in the city of quebec, I dont need much but 50k is the minimum we are aiming… it can take years to get there.. it will take years… but it would be nice to make a strategy tho. [priority:: 3] [token_scale:: 3] [created:: 2026-07-14] [area:: app] *(Ticket : [[Tickets/T58 - Strategie Tarifaire Pro et Seuil de Rentabilite 50k|T58]])*

### Not now (Phase 3)

Telegram bot · email gateway · iOS Share Sheet · AI profile auto-cluster · rich-text editor · generative-AI writing (the anti-mission).

---

## How it works — reference

### Tech stack

- **Frontend** — Astro (static-first + islands) + Svelte 5 (runes only: `$state`/`$derived`/
  `$effect`) + the Standard typography engine. View Transitions for navigation.
- **Backend** — Cloudflare Pages Functions (edge, zero cold starts). API at `/api/*`.
- **Database** — Cloudflare D1 (SQLite, FTS5). **Storage** — R2 (markdown + attachments).
  **Search** — Vectorize (semantic / Mycelium graph).

### Physical metaphors (naming)

Code reads like a place you visit, not abstract CS:

| Directory       | Metaphor     | Responsibility            |
| :-------------- | :----------- | :------------------------ |
| `garden/`       | The Domain   | business logic, entities  |
| `shed/`         | The Tools    | shared utilities          |
| `press/`        | The Printer  | typography engine         |
| `atelier/`      | The Workshop | editor tools              |
| `layouts/`      | The Terrain  | UI system                 |
| `compass/`      | Navigation   | command palette           |
| `modules/`      | Growth       | feature modules           |

### Domain models

`Root` (CF environment — D1/R2/Vectorize bindings) · `User` (tier, role, api_key_hash) · `Author` (public identity, username, custom domain) · `Note` (the atom — nano_id, slug, visibility, theme, style tokens, lang, expires_at) · `Garden` (a user’s collection) · `Mycelium` (backlinks + related).

### The profile note (root-note model)

The user’s **root note** (`permalink: "/"`, slug `""`) IS their garden’s home, with three roles:
1. **frontmatter = garden-wide defaults** — its theme tokens cascade under every note
   (`theme ← profile ← note`), cached on `user.settings.profileDefaults`.
2. **body = the account page** at `/@user`. ✅ live.
3. **`​```css` blocks = garden-wide CSS** (sanitized, origin-isolated). ⏳ role #3, see above.

One slug resolver (`Note.resolveFrontmatterSlug`, `permalink > slug`, allows `""`) is honored by publish, `Note.create`, and `Note.update`, so `permalink: "/"` lands idempotently from both Obsidian and the web writer. Schema: `packages/utils/profile-schema.js`.

> **Unpublish = hard delete.** *“Unpublish”* in Obsidian *permanently* deletes server-side
> (`Note.destroy`: D1 row, R2 content, attachments, backlinks, Vectorize embedding, profile
> cache). The local note stays (`publish: false`). Republishing creates a *new* note.

### The six temperaments

We apply the right one automatically (users don’t pick): Construct (Swiss) · Blueprint (Documentation) · Letter (Humanist) · Chronicle (Editorial) · Treatise (Academic) · Exhibit (Gallery). All built on `@stnd/styles` CSS variables.

> [!Question] Francis
> That… its written in the doc, but nothing in the todos for the code, and I’m actually not sure about this one, I think human might prefer to put it themself or it will feel that we play with their content.
>
> In the obsidian plugin, there is however a button to ask the ai to generate a custom theme for the note and [ ] that might need some time to think about this one, first I’d like it to use the cloudflare ai instead of directly anthropic, does call can be cheap as not a lot of thinking need, but we do have to enrich the default prompt

### Quick start

```bash
pnpm install
pnpm dev               # Astro dev server (port 8089)
pnpm dev:all           # with Cloudflare Wrangler (SSR, port 8088)
pnpm build             # production build
node scripts/manage-notes.mjs   # manage notes via CLI
pnpm db:reset:local            # reset local D1
```

### Data layer notes

- Secrets: `.dev.vars` (local) + `wrangler secret put` (prod). **Never** in `wrangler.toml`.
- Rate limiting: D1 `rate_limits` (migration 0008) — ai/theme 10/min, publish 60/min,
  attachment 30/min, report 5/10min (fail-open).
- Upload & storage limits: 100 MB max per file (`MAX_FILE_SIZE_BYTES`); quotas per tier (`anonymous` 100 MB/note, `free` 1 GB, `paid` 25 GB, `admin` 100 GB) enforced via `@modules/core/models/StorageQuota.ts`.
- Content-addressed deduplication: Uploaded assets are keyed by SHA-256 (`${userId}/attachments/${contentHash}.${ext}`). Re-uploads check `bucket.head` first, skipping redundant R2 storage and avoiding duplicate quota consumption.
- Moderation & Legal: Abuse reporting via D1 `reports` (migration 0004) and `modules/moderator/actions.ts` (`reportNote`, `getModeratorReports`, `resolveReport`). Legal pages live at `/terms` and `/privacy` with footer links.
- Compost: standalone cron worker `workers/compost/` (daily 04:00 UTC).

### Framework integration

Built on [`@stnd/core`](../../packages/core/README.md) (the Astro orchestrator). Typography via [`@stnd/press`](../../packages/press/README.md) remark/rehype (backlinks, tags, obsidian-links, typography). UI from [`@stnd/ui`](../../packages/ui/README.md) + layouts from [`@stnd/layout`](../../packages/layout/README.md). 80+ utilities from [`@stnd/utils`](../../packages/utils/README.md). See [packages/README.md](../../packages/README.md) and the manual.
