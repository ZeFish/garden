---
title: Standard, stnd.build and Standard Garden — Project Overview
created: 2026-09-28
type: note
publish: false
visibility: private
tags:
  - overview
  - stnd
  - garden
---

# Standard, stnd.build and Standard Garden — Project Overview

> A single-file, in-depth portrait of the **Standard** framework (published at **stnd.build**) and of **Standard Garden** (published at **standard.garden**, short domain **stnd.gd**). Its goal is to convey the scope of the work already done, the way it is engineered, and the potential of what it can become.

**How to read this document.** Sections 1–3 give the idea and the map (10 minutes). Sections 4–6 describe the product, Standard Garden, in detail. Section 7 describes stnd.build. Section 8 opens the framework. Section 9 explains how the work is engineered and kept honest. Section 10 lists the potential and, just as importantly, the open gaps.

**A note on accuracy.** Every number and claim below was checked against the repository or the live sites on 2026-09-28. Where the project's own documentation disagrees with the code, the code wins and the discrepancy is listed in [section 10.4](#104-known-gaps-and-documentation-drift). Nothing here is aspirational unless it is labelled as such.

---

## Table of contents

1. [The project in one page](#1-the-project-in-one-page)
2. [The idea: why this exists](#2-the-idea-why-this-exists)
3. [The ecosystem map](#3-the-ecosystem-map)
4. [Standard Garden (standard.garden) — the product](#4-standard-garden-standardgarden--the-product)
5. [Standard Garden — feature inventory in detail](#5-standard-garden--feature-inventory-in-detail)
6. [Standard Garden — architecture and operations](#6-standard-garden--architecture-and-operations)
7. [stnd.build — the public face of the Standard](#7-stndbuild--the-public-face-of-the-standard)
8. [The framework (`@stnd/*`)](#8-the-framework-stnd)
9. [How the work is engineered](#9-how-the-work-is-engineered)
10. [Potential, roadmap and honest gaps](#10-potential-roadmap-and-honest-gaps)
11. [Appendix](#11-appendix)

---

## 1. The project in one page

**Standard** is a design-and-publishing framework built on Astro, Svelte 5 and the Cloudflare edge. Its premise: *beauty should be a default, not a decision.* Every size, space and color on a page derives from a few mathematical constants (the golden ratio for layout, the silver ratio for type, the OKLCH color space for color), so a plain Markdown file comes out typeset like a printed book without the author configuring anything.

**stnd.build** is the framework's public face: a landing page that documents itself live (every specification it prints is measured from the running stylesheet), a bookshelf of norms and reference documentation (the *Manual*), a component playground and a set of diagnostic pages, one for every fatal error the framework can raise.

**Standard Garden** (standard.garden) is the product built on the framework. It is best described as *Pastebin for prose*: paste any text (or a roll of photos), and in about ten seconds you have a beautifully typeset page at a permanent URL, with no account required. Behind that front door sits a real publishing platform:

- accounts with passwordless sign-in (email code, Google, passkeys),
- notes with three visibility levels and scheduled publication,
- a two-way Obsidian plugin so a local vault can be published as a live website,
- a semantic "Mycelium" (backlinks plus vector-embedding related notes) and a read-only AI librarian,
- custom domains through Cloudflare for SaaS,
- Stripe billing, moderation tools, export of everything as plain Markdown, and a daily composting worker that expires anonymous notes.

The founding rule connecting all of it is **file over app**: the author's files are plain Markdown on their own disk; the Garden is an enlightened mirror, never the source of truth.

### The numbers (verified 2026-09-28)

| Measure | Value |
| :--- | :--- |
| Repository history | 3,178 commits, first commit 2025-11-27 (about 10 months) |
| Commits since 2026-06-01 | 871 |
| Live sites | stnd.build and standard.garden both answer HTTP 200; stnd.gd 301-redirects |
| Garden feature modules | 25 vertical slices in `apps/stnd.gd/modules/` |
| Garden code (modules only) | about 33,000 lines of TS/JS/Astro/Svelte/SCSS |
| stnd.build code (modules only) | about 9,100 lines |
| Framework packages (`packages/`) | about 51,000 lines across 25 package folders |
| Obsidian plugin | about 14,400 lines, version 0.1.34 |
| Documentation corpus | 58 Manual pages + 27 Guide pages, about 49,000 words |
| Themes | 27 theme folders (26 with a `tokens.yaml` source), compiled to several targets |
| Self-hosted typefaces | 70 font packages |
| Local icon library | about 1,500 Phosphor + 3,324 MingCute SVGs + 10 Lottie animations |
| Garden test suite | **13 test files, 110 tests, all passing** (run today, 1.7 s) |
| stnd.build test suite | 4 smoke tests, all passing (run today) |
| Garden database migrations | 6 (`0000`–`0005`) |
| Package versions | `@stnd/core` 0.22.52, `@stnd/styles` 0.10.15, `@stnd/themes` 0.8.9, `@stnd/press` 0.10.1, `@stnd/launcher` 1.3.20, `@stnd/account` 0.2.29, `@stnd/modules` 0.6.33; Garden app 0.3.55; stnd.build 0.1.51 |

---

## 2. The idea: why this exists

### 2.1 The four invariants

Every feature, every interface detail and every line of code must pass through four filters. Proposals that violate one are rejected by default (this is written into the project's decision registry).

1. **Beauty is default.** Five centuries of typographic practice (Gutenberg's baseline grid, Manutius's proportions, Swiss modernist precision) are applied automatically. Nobody should configure margins to deserve good typography. The project's shorthand: *your mother's recipe should look like it belongs in a prestige cookbook, without her doing anything.*
2. **Friction is the enemy.** Ten seconds from thought to public URL. No required signup, no dashboard, no deployment step.
3. **The file is yours (file over app).** Content is plain Markdown. Applications are interchangeable readers. If the servers go dark tomorrow, the writing remains intact and legible.
4. **Sustainable by architecture.** Static-first, edge logic, minimal JavaScript, boring technology. Efficient code is treated as an ecological position rather than a benchmark. The stated target is 10,000 users for under $200 per month.

### 2.2 The three respects

The same values are framed as a charter toward three stakeholders. If a feature compromises one of them, it does not belong in the Garden.

| Respect | Promise | How it shows up in the product |
| :--- | :--- | :--- |
| **The Author** | Professional typography without labor, and total ownership of the work | Automatic typesetting, six temperaments, plain-Markdown files, full export, account deletion that cascades through every store |
| **The Reader** | Do not squander their attention; speed is respect | Static HTML at the edge, zero tracking scripts, no popups, no layout shift, a calm reading experience |
| **The World** | Efficiency is ethics | Serverless edge execution, no idle servers, anonymous notes composted after seven days |

The project's claim is that most platforms sacrifice two of these three stakeholders to extract profit from the third, and that a well-made tool honors all three.

### 2.3 Slow Web lineage

The Garden situates itself in the IndieWeb and digital-garden tradition (Mike Caulfield's *The Garden and the Stream*, Maggie Appleton, Tom Critchlow): own your identity and data, publish on your own site, replace chronological feeds with a topography of linked, evolving notes. Concretely, that shows up as design decisions that are unusual for a modern product:

- **No feed, no likes, no follower counts.** The only social primitive is a *citation*: a wikilink from another note.
- **Discovery is non-algorithmic.** Related notes come from semantic similarity, not engagement metrics.
- **`/daily`** surfaces one note per day to everyone, an explicit alternative to a personalized infinite feed.
- **The AI never writes.** The assistant (called Hyphe) only reads and connects; it will not ghostwrite. This is recorded as a permanent architecture decision (ADR-005).
- **Impermanence is a feature.** Anonymous notes are *annuals*: they live seven days and are then permanently deleted.

### 2.4 The Standard and the Instance

A structural duality runs through both the philosophy and the code:

- **The Standard** is rigid: the grid, the technical discipline, the typographic invariants, the software constraints.
- **The Instance** is volatile: whatever a person pastes or writes.

Without the Standard, the instance collapses into unreadable data. Without the instance, the Standard is an empty structure. The project's short formulation is *structure vs. chaos, and the tension between them is the engine.* It even applies to the working relationship: the agent brings structure and catches the drift, the author brings the vision and the mess that grows.

### 2.5 Progressive disclosure

A newcomer does not need to master the system to produce dignified work. Understanding unfolds with project maturity:

| Stage | What you do | What you need to know |
| :--- | :--- | :--- |
| Day 1 | `npx @stnd/cli new my-project`, drop Markdown files in a folder | Nothing. Grid, ratios and type ladder apply automatically |
| Week 2 | Change one word: `theme: humanist` | One word re-anchors the whole visual identity |
| Month 1 | Follow a Cookbook blueprint (blog, landing page, garden) | File topologies for real projects |
| Month 3+ | Author custom vertical slices, hooks, UI primitives | The engine, as documented in the Manual |

---

## 3. The ecosystem map

### 3.1 The three pillars

The project is organized as three pillars that live inside their own projects rather than in a separate document:

| Pillar | Role | Lives in |
| :--- | :--- | :--- |
| **Vault** | The substrate: a folder of plain files that is the single source of truth. Readable in Finder, Obsidian or a terminal even if every tool disappears | `vault/` (conventions), a personal Obsidian vault symlinked in |
| **Standard** | The structure: the framework (`@stnd/*`), the norms, and the maintenance dashboard that keeps them coherent | `packages/`, published as the bookshelf at stnd.build/manual |
| **Garden** | The expression: where the Vault becomes public, beautifully | `apps/stnd.gd`, published at standard.garden |

Naming rule: *there is one product, the Garden.* The `::` notation (Standard::Vault, Standard::Design…) names *chapters of the norms*, never separate products.

### 3.2 How the pieces fit

```mermaid
flowchart LR
  subgraph Local["On the author's machine"]
    V["Vault: plain Markdown files"]
    O["Obsidian + Standard Garden plugin"]
    V --- O
  end

  subgraph Edge["Cloudflare edge"]
    G["Standard Garden (Astro on Workers)"]
    D1[("D1: notes, users, reports")]
    R2[("R2: Markdown + attachments")]
    VZ[("Vectorize: embeddings")]
    AI["Workers AI"]
    G --- D1
    G --- R2
    G --- VZ
    G --- AI
  end

  W["Anonymous web writer / paste"] --> G
  O -- "publish / sync (API key)" --> G
  G --> Reader["Reader: static, typeset page"]

  subgraph FW["Standard framework: @stnd/*"]
    C["core + modules"]
    P["press (Markdown to typeset HTML)"]
    S["styles + themes"]
    L["launcher"]
  end

  FW -. "powers" .-> G
  FW -. "powers" .-> B["stnd.build: landing, Manual, playground, diagnostics"]
```

### 3.3 The monorepo

The repository is a pnpm + Turborepo workspace. The `apps/` folder holds every project; each project's own `README.md` is its single source of truth (frontmatter `status` and `maturity`, plus present / past / future sections). Apps relevant to this document:

| App | What it is | Status / maturity |
| :--- | :--- | :--- |
| `apps/stnd.gd` | **Standard Garden**, the production publishing product | active / tree |
| `apps/stnd.build` | **stnd.build**, the framework's public site and Manual | active / sprout |
| `apps/obsidian-standard-garden` | The Obsidian plugin that bridges a vault to the Garden | shipped, v0.1.34 |
| `packages/*` | The `@stnd/*` framework, 25 package folders | active / tree |

Other projects share the same framework and demonstrate its reach (listed here for context, not detailed): `reveal` (a Rust + Tauri + Svelte 5 RAW photo development app), `reveal.photos`, `utopie.studio`, `raycast-obsidian`, `translate`, `plant-dashboard`, plus parked or future experiments (`ade`, `ade-desktop`, `emulsion`, `design-labs`, `obsidian-notion`, `garden-mac`).

---

## 4. Standard Garden (standard.garden) — the product

### 4.1 One line

**The fastest way from thought to a beautiful URL.** Paste text (or a roll of photos), get a gorgeous page in about ten seconds, no account needed. A utility, not a platform — closer to WeTransfer for prose than to a social network.

### 4.2 The first ten seconds

The homepage *is* the editor. A stranger with no session:

1. types or pastes text into the writer that fills the page,
2. presses **Plant**,
3. is redirected client-side to `/a/<nanoId>`, where the note renders immediately with a title derived from its first heading.

No sign-up prompt appears. This flow was re-verified in a fresh browser session on 2026-07-29 with no console errors and no friction found. The resulting note is an **annual**.

### 4.3 The lifecycle: annuals and perennials

| Stage | How you get there | URL | Lifespan |
| :--- | :--- | :--- | :--- |
| **Annual** | Publish with no account | `/a/{nano_id}` | Exactly 7 days, then permanently deleted |
| **Perennial (free account)** | Sign in (email code, Google or passkey) | `/@username/slug` | Does not expire |
| **Perennial (paid membership)** | Subscribe ($80/year) | same, plus perks | Does not expire; adds private notes, custom domains, higher storage quota, root-index publishing |

Two details make this more than a slogan:

- **One-click adoption.** An anonymous note page shows a conversion banner. After signing in, a single click claims the note into the permanent garden, clears its expiry timer and makes it available for Obsidian sync.
- **Real deletion.** A worker (`workers/compost/`) runs daily at 04:00 UTC and cascades deletion across D1 rows, R2 objects, attachments, backlinks and Vectorize embeddings. The philosophy documents state plainly that no ghost copies are kept.

### 4.4 Visibility and the double guardrail

Notes have three visibility levels: **public**, **unlisted** and **private** (default private). Publishing from Obsidian is protected by a deliberate **double guardrail**: a note goes live only if *both* `visibility: public` (or `unlisted`) *and* `publish: true` (or a valid date) are present. If either is missing, false or private, it is never exposed. This exists so personal journals and drafts cannot be published by accident.

`publish:` also accepts a **date**, which schedules the note. A single function, `isPublishLive` in `modules/core/models/publish.ts`, is the only place allowed to decide whether a note is live right now. It replaced several inconsistent copy-pasted checks (including a duplicated SQL `CASE` expression) and fixed a bug where a future publish date went live immediately. It is used by permission checks, by the SQL that powers every public listing and feed, and by the RSS builder. The owner can still open their own scheduled note to preview it; other visitors are walled off exactly as with a private note.

### 4.5 The profile note

A user's **root note** (`permalink: "/"`) *is* their garden's home page and plays three roles:

1. **Frontmatter is garden-wide defaults.** Its design tokens cascade under every note (`theme ← profile ← note`). Cached on the user record.
2. **Body is the account page** at `/@user`. Live since 2026-06-15.
3. **CSS blocks are garden-wide styling**, gated on origin isolation: arbitrary CSS is allowed only on a custom domain or dedicated subdomain; the shared origin accepts sanitized tokens only, because free-form CSS there would be an attack surface.

The garden owner can also switch off participation in the public network (`mycelium: false`) or, on a custom domain, hide the command palette from visitors (a `garden-launcher: false` key is planned).

### 4.6 Custom domains

Paid users can bind their own domain (for example `francisfontaine.com`, which is the project's own dogfood) using **Cloudflare for SaaS custom hostnames**. Implemented and tested in `modules/domain-extended`:

- ownership is verified with a real DNS-over-HTTPS TXT lookup against `stnd-verify.<domain>`,
- `setCustomDomain` / `removeCustomDomain` call the real Cloudflare custom-hostnames API and roll back the database write if provisioning fails,
- SSL certificates are provisioned automatically,
- a stable `/profile` link always resolves to your own canonical profile, whichever domain you happen to be on.

### 4.7 The Mycelium and Hyphe

The **Mycelium** is the Garden's connective tissue: *it reads everything, connects meaningfully, and writes nothing.*

- **Referenced by (citations).** A wikilink from another gardener's note is recorded as a citation, the only social primitive. Backlinks are computed in SQL.
- **Related notes.** Published notes are embedded (Cloudflare Vectorize) and surfaced by semantic similarity rather than tags or keywords.
- **`/mycelium`** is a public discovery page with note cards, topic filters and search.
- **`/daily`** shows one communal note per day; **`/random`** is a serendipitous walk.
- **Hyphe** is the reading intelligence. Through the launcher (`::ask` or `::hyphe`), a user can hold a semantic conversation with their own garden, implemented as retrieval-augmented generation over notes using Cloudflare Workers AI (`llama-3.1-8b-instruct`) and Vectorize. It answers only from what has actually been written, and by design never produces original prose for the user.

### 4.8 The Obsidian bridge

The companion plugin (`apps/obsidian-standard-garden`, roughly 14,400 lines) turns a local Obsidian vault into a live website. It is organized as two products under the Standard umbrella: **Atelier** (the local studio: themes, snippets, writing, no account, works offline) and **Garden** (the web bridge: account, publish, sync).

**Connecting.** The user pastes a personal API key (`sg_…`, shown in the Garden via `::api`); the plugin verifies it and shows the `@username` and account tier.

**The Standard panel** (a flower icon in the right sidebar) has four collapsible sections:

| Section | What it does |
| :--- | :--- |
| Garden | Lifecycle status (Local draft, Public, Unlisted, Private), one-click publish / sync, live URL copy, online preview, safe unpublish |
| Roots | Granular privacy controls, compost expiration timers, vault-wide defaults |
| Mycelium | Note connections, cross-vault backlinks, access to Hyphe |
| Design | Theme picker and visual style tokens, no CSS required |

**Commands** (all in the Obsidian command palette) use the garden vocabulary: *Plant seed* (publish), *Uproot seed* (unpublish), *Tend the garden* (sync all), *Harvest seeds* (pull notes created online), *Prune garden* (clean up), *Ask Hyphe*, *Set note theme*, *Reset note styling*, plus visibility setters, share dialog, publication-status check and short-URL copy.

**Sync.** The default direction is push-only: local files are treated as sacred and are never altered or deleted by remote actions. An optional two-way mode ("cross-pollination") pulls web edits back into the vault. Automation is named after natural cycles: *Morning Dew* (sync 5 seconds after Obsidian starts) and *Seasonal Rhythms* (background sync every 15 minutes to 12 hours). Excluded folders are never uploaded even if they carry publishing frontmatter.

**Bulk publish, designed around confidence** ("upload my whole photo portfolio and be sure nothing is missing"):

- images are de-duplicated by content hash, so re-syncs are fast and quota is preserved,
- a throttle respects the server's rate limits with retry and back-off on HTTP 429,
- runs are resumable: notes whose content hash has not changed are skipped,
- a post-sync reconciliation diffs vault against garden ("487 notes and 2,310 images online, 0 missing").

After a successful publish the plugin stamps the local note with `garden-url:` (and a short link), so the file permanently remembers its online address. The design-token rule is shared: any custom frontmatter key becomes a CSS variable, both in Obsidian and on the web.

### 4.9 Photography and visual essays

The Garden is explicitly not text-only. From plain Markdown, with no HTML or classes:

- **Implicit grids.** Two or three images on consecutive lines become a diptych or triptych with mathematically equalized heights and **zero cropping**; vertical, horizontal and panoramic frames keep their true composition. On phones the row collapses into a single column.
- **`::hero`** breaks an image out of the reading column to full bleed.
- **`::screen`** creates screen-by-screen pacing; `::screen full … ::end` wraps a whole section. **Space** glides to the next photograph, gallery, video or screen break; **Shift+Space** goes back.
- **Lightbox** with distraction-free viewing.
- **Gallery mode** (`type: gallery` or `photo`): a floating action dock, click and Shift-click range selection, and a client-generated **batch ZIP download** of selected high-resolution photos, positioned as a human alternative to a cold cloud folder for client delivery.
- **Recursive folder drag-and-drop.** Drop an entire directory onto the writer; images are traversed with the File System Directory API, uploaded straight to R2 through signed URLs, and the Markdown scaffold is inserted automatically as uploads finish.
- **Image delivery.** Uploads are content-addressed by SHA-256, and every rendered image is rewritten to Cloudflare Image Transformations (`/cdn-cgi/image/format=auto,quality=85,width=…`) sitting in front of the R2-backed `/cdn` route.

### 4.10 Reader-side niceties

- **Deep linking.** Select a passage and press Cmd/Ctrl+Shift+L (or `::highlight`); the copied link scrolls to and highlights exactly that text for whoever opens it.
- **`::cite` and "Quote Selection"** create a new note that references the current one from a selection (restricted to `.prose` content).
- **Raw view.** Every note has a plain-Markdown twin at `/{slug}/raw` (or `::raw`).
- **Resume.** `::resume` reopens the last page read, using a cookie with open-redirect protection.
- **Password-protected notes** through frontmatter, as a casual visitor gate (the documentation is explicit that it is not cryptographic access control).
- **Typography by locale.** Smart quotes, real em dashes, orphan prevention, and locale-aware spacing: in French a non-breaking thin space before `: ; ! ?` and inside guillemets. Supported locales: English, French, German, Spanish, Italian. The note's `lang:` frontmatter drives it.
- **Also supported:** `==highlight==`, Obsidian callouts (13 semantic types with collapsible variants), captions, heading anchors, syntax highlighting, math and Mermaid diagrams, e-ink and dyslexia-friendly rendering modes, dark mode and print styles.

### 4.11 The launcher ("the Gate")

`Cmd/Ctrl+K`, or typing `::` anywhere, opens a command palette that reaches every feature: `::login`, `::api`, `::share`, `::export`, `::resume`, `::raw`, `::help`, `::my-notes`, `::ask`, and more. Commands are grouped into action bundles (navigation, notes, editor, sharing, system, language, color modes, debug) and *views* (full Svelte panels: account settings, login, share, moderator, help, ask, welcome, my notes, first-time). Two touches worth noting: every `::command` printed in the documentation is itself clickable and opens the palette pre-filled, so **the documentation is a control panel**; and the palette doubles as the user's dashboard (`::my-notes` is a searchable, paginated table with edit / visibility / delete actions, scoped server-side to the caller's own notes).

### 4.12 Sovereignty: export and deletion

- `::export` gives the current note as `.md`; `::export-with-attachments` gives a ZIP with images; `::export-my-garden` exports the entire garden as a ZIP of Markdown files.
- **Unpublish is a hard delete** server-side (D1 row, R2 content, attachments, backlinks, Vectorize embedding, profile cache). The local file stays with `publish: false`.
- **Account deletion cascades** through user, session, account, passkey and note records, deregisters custom hostnames on Cloudflare, purges caches and invalidates session cookies. This is covered by dedicated tests.

### 4.13 Publishing from anywhere: the API

An authenticated REST API (`/api/publish`, `/api/publish/[slug]`, `/api/publish/attachment`, `/api/me`, `/api/ai/*`, `/api/og.png`, `/api/users/[id]/custom.css`) lets anything that can `fetch` publish, and a CLI mirrors it. Publishing, attachment upload and AI calls are rate-limited (see 6.5). Notes get Open Graph images generated on demand and per-garden RSS feeds (`/feed/@username`). Separately, a statically prerendered `/rss.xml` serves the author's own vault-authored articles directly from the vault at build time.

### 4.14 Moderation and legal

Abuse reports are stored in D1 and handled through a moderator panel with three fully working tabs: notes (search, pagination, view, delete), users (search, tier and role changes, ban and unban) and an activity log. Terms and privacy pages are live with footer links.

---

## 5. Standard Garden — feature inventory in detail

A compact reference of what exists in code today. "Module" is a folder in `apps/stnd.gd/modules/` (a vertical slice, see section 8.2).

### 5.1 Modules (25)

| Module | Responsibility |
| :--- | :--- |
| `core` | The app spine: domain models (`Root`, `User`, `Author`, `Note`, `Garden`, `Mycelium`), primary routes (`/`, `/@[username]`, `/daily`, `/random`, `/profile`, `/terms`, `/privacy`), middleware, global actions, dynamic theme CSS, shared client boot |
| `api` | Backend endpoints for publishing, profile data, AI and OG images; D1-backed fixed-window rate limiter (fail-open by design) |
| `note` | The catch-all note route: composes press rendering, metadata, backlinks, related notes, TOC and card surfaces |
| `editor` | The web writer under `/writer/[...slug]`: smart paste, CodeMirror, image handling |
| `writer-toolbar` | Design controls injected into the editor toolbar hook zone |
| `upload-system` | Global drag-and-drop upload UI and server actions (with dedup and security tests) |
| `cdn` | R2-backed `/cdn/[...path]` origin; deliberately untransformed because Cloudflare Image Transformations sits in front |
| `launcher` | Command-palette actions and views (account, login, share, moderator, ask, my notes…) |
| `graft` / `graft-cite` | The floating selection toolbar and the citation / quote actions it hosts |
| `mycelium` | Public discovery page and its paginated action |
| `gallery` | Photo selection, hover rings, batch ZIP download, via a server-side `note:render` hook |
| `password-gate` | Frontmatter password protection, also plugged in through `note:render` |
| `export` | Markdown and ZIP export endpoints and launcher actions |
| `raw` | The `/{slug}/raw` plain-Markdown view |
| `continuity` | `/resume` and last-page tracking |
| `billing` | Stripe Checkout, customer Portal and signed-webhook tier sync; returns explicit config errors when secrets are missing |
| `pro` | The `/pro` tier-comparison page |
| `domain-extended` | Custom-domain verification and provisioning |
| `moderator` | Privileged moderation actions with role checks |
| `user-feed` | `/feed/@username` RSS/XML |
| `rss` | The prerendered `/rss.xml` of vault articles |
| `static` | Curated static pages and well-known endpoints |
| `guide` | The user-facing Guide at `/guide` |

Each is removable: deleting the folder disables the feature without breaking the build. The architecture test for this is the dependency-cruiser boundary check that runs in every build.

### 5.2 Domain model

| Model | Role |
| :--- | :--- |
| `Root` | The Cloudflare environment wrapper (D1, R2, Vectorize bindings) |
| `User` | Account: tier, role, hashed API key, permission checks (`canView`, `canEdit`, `canDelete`) |
| `Author` | Public identity: username, custom domain, public notes |
| `Note` | The atom: nano ID, slug, visibility, theme, style tokens, language, expiry |
| `Garden` | A user's collection |
| `Mycelium` | Backlinks, embeddings, related-note computation |

Supporting classes include `ThemeResolver` (the theme ← profile ← note cascade), `StorageQuota`, `RateLimit`, and a single slug resolver (`Note.resolveFrontmatterSlug`, `permalink` over `slug`, allowing an empty slug for the root note) honored identically by publish, create and update so a note lands idempotently from Obsidian or the web writer.

### 5.3 Tiers and limits

| Tier | Per-file / note storage | Notes |
| :--- | :--- | :--- |
| `anonymous` | 100 MB per note | 7-day expiry |
| `free` | 1 GB | Permanent |
| `paid` | 25 GB | Permanent, custom domains, private notes |
| `admin` | 100 GB | Operator |

A hard 100 MB per-file cap applies to all tiers. Quotas are enforced in `StorageQuota.ts`.

### 5.4 Themes ("temperaments") available to a note

The Garden speaks of six classical temperaments, plus two functional companions, on top of a larger theme engine:

| Temperament | Character |
| :--- | :--- |
| Humanist | Warm, cream paper, generous rhythm; letters and personal essays |
| Book | Classical literary typography, drop caps, strict margins; memoirs |
| Frank | Heavy editorial weight, assertive headings; opinion and manifestos |
| Calm | Soft palette, spacious leading; poetry and evening reading |
| Documentation | Structured clarity, blue accents, monospaced detail; technical writing |
| Occult | Dark palette with gold accents; nocturnal, esoteric notes |
| E-Ink (companion) | Pure 1-bit rendering for reflective screens |
| Dyslexia (companion) | Weighted letterforms and widened spacing |

Users can override with one frontmatter line (`theme: documentation`) or by setting individual design tokens; the default is always designed to be beautiful.

---

## 6. Standard Garden — architecture and operations

### 6.1 Stack

| Layer | Choice |
| :--- | :--- |
| Frontend | Astro 7 (static-first with islands), Svelte 5 (runes only), the Standard typography engine, View Transitions |
| Runtime | Cloudflare Workers via `@astrojs/cloudflare` (edge, no cold starts) |
| Database | Cloudflare D1 (SQLite, FTS5), accessed with Kysely |
| Object storage | Cloudflare R2 (Markdown content and attachments) |
| Semantic search | Cloudflare Vectorize; Workers AI for embeddings and the Hyphe model |
| Authentication | Better Auth with passkeys (WebAuthn), email one-time codes (Resend) and Google OAuth |
| Billing | Stripe (Checkout, Portal, signed webhooks) |
| Observability | Workers logs and traces enabled with full sampling |
| Editor | CodeMirror 6 (Markdown and YAML) |
| Tests | Vitest for the Garden, `node --test` smoke tests for stnd.build |

### 6.2 Request flow for reading a note

1. The request hits a Cloudflare Worker at the nearest edge location.
2. Middleware builds a per-request Better Auth instance bound to that request's D1 binding (see 6.4) and resolves the session.
3. The `note` module resolves the slug (including profile-note and custom-domain routing) and asks `User.canView` and `isPublishLive` whether this viewer may see it.
4. Markdown is loaded from R2 and passed through **`@stnd/press`**, which produces typeset HTML; a pipeline hook (`note:render`) lets modules such as `password-gate` or `gallery` take over rendering without the route knowing they exist.
5. The theme cascade (`theme ← profile ← note tokens`) resolves into CSS variables, backlinks and related notes are attached, and images are rewritten to Cloudflare Image Transformations.
6. HTML is returned; the reader receives no tracking scripts.

The stated latency model is around 50 ms globally from the nearest edge with a hot isolate and an edge D1 query, versus roughly 800 ms for a traditional cold-start serverless design in a distant region. These are the project's design estimates, not benchmarks run for this document.

### 6.3 Data layer

- **Migrations** live in `src/migrations`: a single v1 baseline, `0000_complete_schema`. Dev/test seed data is in `src/seeds/dev-seed.sql` (not a migration).
- **Content addressing.** Attachments are keyed `${userId}/attachments/${sha256}.${ext}`; uploads check `bucket.head` first, so identical files cost no extra storage or quota.
- **Secrets** are never committed: `.dev.vars` locally, `wrangler secret put` in production, with a documented rotation procedure.
- **Local development** uses local D1 and R2 emulation; Vectorize has no local emulation, so dev proxies to the real index.

### 6.4 Security posture

- **No global state in the isolate.** A Worker serves concurrent requests in one V8 isolate, so a database or auth client bound to one request's environment must never live in module scope. The framework forbids the singleton pattern and constructs the auth instance inside middleware per request. This is documented as an explicit engineering directive (and the failure it prevents, `Cannot perform I/O on behalf of a different request`, is named in the docs).
- **Passwordless by decision** (ADR-008): passkeys and email codes, no passwords to leak.
- **Server-side scoping.** Actions such as `listMyNotes` take the owner from the session, never from client input.
- **Sanitized styling.** Free-form CSS is only permitted on origin-isolated custom domains.
- **Open-redirect validation** on the resume endpoint; hardened launcher login registration.
- **Dedicated test files** cover security hardening, upload security, account deletion, claim-note, storage quota, publish liveness, CDN behavior, reports and domain flows.

### 6.5 Rate limits (D1-backed, fixed window, fail-open)

| Action | Limit |
| :--- | :--- |
| AI theme / AI ask | 10 per minute |
| Publish | 60 per minute |
| Attachment upload | 30 per minute |
| Report | 5 per 10 minutes |

Fail-open is deliberate: if the limiter's own storage misbehaves, the product keeps serving readers rather than locking users out.

### 6.6 Operations

- **Deployment.** `astro build && wrangler deploy`. The first production version shipped on 2026-06-23 together with the compost worker, remote migrations and Stripe configuration. A single worker (`garden`) is production.
- **CI/CD.** GitHub Actions for CI, production app deployment, package release (automatic version bumps), an npm access audit, and syncing of the Obsidian plugins and standalone repositories.
- **Build gate.** The Garden's build runs a dependency-cruiser boundary check first, then `astro build`. A `pnpm check` variant forces local Cloudflare bindings during prerender for CI.
- **Scheduled cleanup.** The compost worker (`workers/compost/`) has its own tests.

---

## 7. stnd.build — the public face of the Standard

### 7.1 Four jobs

1. **The landing page**: the framework's storefront and its own living specimen.
2. **The bookshelf (the Manual)**: the Standard::* norm books plus the technical reference for every `@stnd/*` package.
3. **A component playground** for UI primitives, CSS, layouts and tokens.
4. **Fatal-error documentation**: every fatal error the framework can raise logs a link to an explanation page here (what, why, how to fix).

### 7.2 The landing page documents itself

The page (shipped July 2026) is a design homage to 1970s graphic-standards manuals (NASA and EPA style): decimal sections, a single federal-red seed color, Helvetica Now and Berkeley Mono. Its signature is that **it cannot drift from the system it describes**: every printed specification (type-scale sizes, color values, ratios, the effective date) is measured from the running stylesheet through `getComputedStyle`. The page states this itself: *the manual is the system, rendering itself.* Sections include Introduction and Quickstart with the progressive-disclosure ladder, CLI scaffolding (`npx @stnd/cli new my-project`, with `garden`, `blog` and `landing` templates and a `stnd module` slice generator), the Cookbook, the four invariants, the module system, the hook system, typography, color and more.

### 7.3 The Manual

The Manual is a published site with sections for Philosophy, Standards, System, Modules, Cookbook, Reference, CSS, Components, Layouts and Diagnostics, with search. Content sources:

- **Hand-written books and guides** in `modules/manual/content/` (58 Markdown pages).
- **Reference pages generated live** from each package's own README, and CSS, component and layout pages read from the source that defines them, so they cannot drift from what ships. (A smoke test validates this corpus and parses the token docs.)

The **Standard::\* norm books** define *what must be true* independent of any implementation:

| Book | Governs |
| :--- | :--- |
| Standard::Vault | Naming (kebab-case, no exceptions), frontmatter (one property set, keys equal design tokens) and the daily journal (`Logs/yymmdd.md`, time headings) |
| Standard::Markdown | CommonMark plus exactly three Obsidian-compatible extensions, shown by specimen |
| Standard::Syntax | The `::` typesetting machine: smart punctuation, locale-aware spacing, orphan prevention, pluggable patterns |
| Standard::Design | Proportion, OKLCH color, type roles, temperaments, layout widths |
| Standard::Photo | Chronological archive (`YYYY/YY-MM-DD/`), immutable originals with sidecar metadata, and the Ingest → Develop → Print pipeline |

The philosophy section adds the manifesto (system invariants), an introduction, the lexicon and a chronology with ten architecture decision records. The System section holds technical guides (architecture, edge database and auth, deployment on Cloudflare, image pipeline ADR, CLI references, deep linking, cleanups and post-processing, Obsidian design tokens and more). The Modules section is a cookbook for manifests and hooks. The Cookbook contains full production topologies (personal blog, landing page).

A guiding principle keeps the two layers honest: the implementation conforms to the books, never the reverse. Confusing a norm with a recipe is described as the fastest way to end up with a norm that only holds because one tool happens to behave a certain way today.

### 7.4 Diagnostics: errors as documentation

The framework fails loudly, and every fatal error links to a page. Fifteen error pages plus an overview exist today, including module duplicate-ID, circular or unresolved dependencies, hook-kind mismatch, launcher trigger collisions, duplicate shortcuts, broken links, content validation failures, empty vault, incomplete press images, and "core is not a module". This makes assumptions about the framework's contracts explicit rather than tribal.

### 7.5 Companion site: the Guide (on standard.garden)

Where the Manual holds norms and reference, the **Guide** (`standard.garden/guide`, 27 pages) holds narrative and philosophy for gardeners: the Slow Web manifesto, the three respects, the six temperaments, and getting-started chapters (invitation, planting the seed, the web writer, the Obsidian atelier, identity and guardianship, styling the soil, artisan shortcuts, editorial and visuals, reading the garden), plus protocol chapters (lexicon and naming, command reference, the Mycelium, the compost pipeline, annuals and perennials, core API reference, CLI, deep linking).

---

## 8. The framework (`@stnd/*`)

### 8.1 Purpose and shape

Standard is *not* a monolithic framework: it is a set of packages composed into an Astro project. The same packages serve two modes:

- **Static (SSG):** a vault or folder of Markdown is loaded at build time, rendered by the press, styled by the design system and deployed to any CDN. Used by documentation sites, portfolios and blogs (stnd.build itself).
- **Server (SSR):** content in D1 and R2, requests on Workers, authentication through `@stnd/account`. Used by Standard Garden.

A whole site's setup is one line in `astro.config.mjs`:

```js
import standard from "@stnd/core";
export default defineConfig({ integrations: [standard({ title: "My Site" })] });
```

Styling, fonts, SEO basics and the command palette are then on by default (the "Gold Standard" set of modules), and any `modules/` folders in the project are discovered automatically.

### 8.2 The module system: vertical slices

A **module** is one feature in one folder, declared by a manifest (`index.module.js`): routes, styles, scripts, components, middleware, actions, content collections and hooks together. The litmus test in the specification: *delete the folder and the feature disappears; the app keeps running.*

```js
// modules/my-feature/index.module.js
export default {
  id: "my-feature",
  routes: [{ path: "/feature", entrypoint: "./routes/index.astro" }],
  styles: ["./styles/feature.scss"],
  hooks: {
    "header:top": "./components/Banner.astro",            // UI zone
    "astro:build:done": [{ action: "./hooks/build.js" }], // logic hook
    "launcher:view": [{ ui: "./views/ShareView.svelte", trigger: "::share" }],
  },
};
```

Manifests also support conditional loading (`status: "disabled"`, `environment: ["dev","build"]`), `dependencies`, `middleware` with ordering, Astro `integrations`, Astro `actions` and `content` collections. Modules are discovered by convention and compiled in memory; an app opts into curated library modules with `moduleLoad: ["@stnd/modules/rss", …]`, and scaffolds its own with `stnd module <name>`.

### 8.3 Hooks: decoupling by publishing to zones

Modules never import each other. They publish to **named hook zones** and whatever listens mounts there, so neither side knows the other exists:

- **UI / action zones** are rendered with `<Hook zone="…" />` or read directly by client code (for example `launcher:action`, `graft:action`).
- **Logic hooks** run through `virtual:stnd/hooks`, with `runHook` (fan out and collect every module's result) and `runPipeline` (thread one value through each handler in order).

A hook name resolves to exactly one kind, never both, and a module that mixes them causes a **build-time fatal error** (`hook-kind-mismatch`) with a documentation link, not a silent split. A concrete payoff is in the Garden: the note route calls a generic `note:render` pipeline, and `password-gate` and `gallery` register on it. The route only knows that *some module may want to override this note's rendering*; any future gate-like module (a paywall, a region lock) can join without touching the route.

### 8.4 Package registry

| Package | Purpose |
| :--- | :--- |
| `@stnd/core` | The Astro integration orchestrator: module discovery, virtual modules, Vite configuration |
| `@stnd/modules` | Module loader and curated drop-in feature modules (robots, sitemap, rss, toast…) |
| `@stnd/styles` | The CSS engine: golden and silver ratios, modular type scale, baseline rhythm, OKLCH color, reset, prose grid, tables, forms, code, print, e-ink, contrast |
| `@stnd/themes` | Theme collection and the multi-target compile pipeline |
| `@stnd/press` | Markdown-to-HTML typography engine on `markdown-it` for Workers: smart quotes, locale spacing, `::` patterns, callouts, highlighting, opt-in sanitization |
| `@stnd/loader-vault` / `@stnd/loader-notion` | Astro content loaders for an Obsidian vault (wikilinks, frontmatter, media) or a Notion database |
| `@stnd/layout` | Root layouts, meta and SEO, header and footer, an encryption envelope layout |
| `@stnd/ui` | Interactive primitives only (dropdowns, awaitable confirm dialogs, context menus); most buttons, badges and cards are plain CSS classes |
| `@stnd/icon` | Astro (build-time inline) and Svelte (runtime file) icon components over local Phosphor and MingCute libraries plus Lottie |
| `@stnd/fonts` | 70 curated self-hosted typefaces following the "Artisan Standard" recipe |
| `@stnd/launcher` | The command-palette engine with a registry of commands and views |
| `@stnd/account` | Better Auth integration: Google, passkeys, magic links, D1 |
| `@stnd/server` | Session helpers, CORS, HTTP errors, i18n detection, standard models |
| `@stnd/client` | Keyboard shortcut manager, gestures, clipboard, e-ink detection |
| `@stnd/store` | A provide / inject service registry for shared state across independent islands |
| `@stnd/cloudflare` | Image URL helpers and the dev-mode dependency-optimization plugin |
| `@stnd/ingest` | DOCX, PDF and HTML to Markdown (heavy converters lazy-loaded) |
| `@stnd/dom` | Server-and-browser HTML helpers: image transforms, heading extraction, partitioning |
| `@stnd/workshop` | A dev-mode inspector with live editing of every CSS token |
| `@stnd/cli` | `stnd new` scaffolding (garden, landing, blog templates) and `stnd module` |
| `@stnd/art` | Seed-based generative avatars and inputs |
| `@stnd/log`, `@stnd/utils` | Scoped logging; dependency-free helpers (slugify, reading time, deep merge, CSS sanitization) |
| `@stnd/ai` | OpenRouter client (currently a README-only package) |

Import rules keep the layers acyclic: utilities import nothing; the orchestrator imports utilities only; feature modules import the orchestrator and utilities but never another feature's internals. The project's Manual sorts packages into Shared, Core, Feature and Tools layers.

### 8.5 The design system: four layers

Standard is *one design system delivered everywhere*: web, Obsidian, Zed and VS Code, and Swift and Home Assistant surfaces.

| Layer | Where | Rule |
| :--- | :--- | :--- |
| 3. User overrides | Per-note frontmatter tokens | Applied last; always wins |
| 2. Themes | `@stnd/themes` (`tokens.yaml` + `theme.scss`) | Authored once, compiled by the pipeline |
| 1. Adapter | `.stnd-adapter` per app | DOM mapping only; no colors, sizes or spacing values allowed |
| 0. Framework | `@stnd/styles` | The golden ratio and the rules, identical CSS everywhere |

**The token rule.** *A custom frontmatter key is a design token: the key equals the CSS variable.* `color-accent: "#C03A17"` in a note becomes `--color-accent` on the rendered page. This is why a single note can art-direct itself without touching a stylesheet, and it is honored identically by the Obsidian theme and the web renderer.

**Proportion.** The golden ratio (1.618) governs layout blocks; the silver ratio (1.414) governs the type scale (`Size = Base × √2^N`, from about 9 px to 90 px across `--scale-d5 … --scale-8`) and line heights; the halfstep (√φ ≈ 1.272) governs gaps. Reading measure is capped at 42 rem (60–75 characters) everywhere, with a `.prose` grid of named, mirrored tracks (`content`, `wide`, `full`).

**Color.** OKLCH, chosen because it models perceived lightness (yellow and blue at the same L look equally light). You supply an *ink*, a *paper* and one *accent*; the engine derives surfaces, borders and semantic states (error, warning, success, info, link) by hue rotation at equal perceived lightness. Accent strategies are triadic (default), complementary or analogous. Dark mode is a deterministic inversion, not a second design: dark surfaces are mixed with `color-mix(in oklch, …)` to avoid pure black, and the accent keeps its hue while its lightness adjusts for contrast.

**Type roles.** Three semantic roles rather than three fonts to choose per page: `text` (reading voice), `interface` (uppercase, spaced navigation and labels) and `mono` (aligned, tabular data and code).

**The theme pipeline is one-way**, which is what removes drift:

```
tokens.yaml + theme.scss
  → scripts/build-tokens.mjs → _tokens.generated.scss
  → scripts/build.js + adapters/*
  → generated/obsidian/*.md · generated/vscode/*.json · generated/zed/*.json · …
  → published as @stnd/themes; each app consumes its adapter output
```

The canonical token list lives in a single file (`packages/utils/theme-tokens.js`), read by every consumer, and the body class in the DOM tells you which layer is active (`.stnd-adapter`, `[data-theme="forest"]`).

**Theme catalogue.** The repository holds 27 theme folders (26 authored from a `tokens.yaml`, plus the hand-written `eink`), among them `humanist`, `book`, `frank`, `calm`, `documentation`, `occult`, `editorial`, `academic`, `gallery`, `international`, `blueprint`, `manifeste`, `venetian`, `forest`, `federal`, `apex`, `avantgarde`, `chalky`, `claude`, `contrast`, `dev`, `dyslexia`, `eink`, `maker`, `mono`, `reveal` and `2064`. The public site advertises 34 native themes (see 10.4).

### 8.6 The press

`@stnd/press` is the engine that makes a Markdown file look like a printed book. It runs on `markdown-it` for Workers and edge environments and provides: smart quotes and punctuation per locale, locale-aware punctuation binding with non-breaking spaces, orphan prevention, the `::` pattern system with a plugin API (patterns are registered by modules and compiled at render time), Obsidian-compatible callouts, wikilinks, tags and backlinks, heading anchors, syntax highlighting, image rewriting through Cloudflare Image Transformations, and opt-in sanitization. Because the source stays plain Markdown with `::` extensions that degrade gracefully anywhere else, the file-over-app promise survives.

### 8.7 The launcher

A reactive-core command palette: an engine (`launcher.ts`) owns the registry, palette state and search; a deliberately dumb Svelte view subscribes to it; modules extend it by registering commands and full Svelte views. A module adds a command with a single `register()` call and it appears for everyone with no wiring in the app. A search index endpoint (`/search-index.json`, built at build time) feeds it for articles, resources and apps.

### 8.8 Ingestion and content sources

`@stnd/loader-vault` treats an Obsidian vault as a first-class Astro content source (wikilinks, frontmatter, media), so a site can be built directly from a folder of notes; `@stnd/loader-notion` does the same for a Notion database; `@stnd/ingest` converts DOCX, PDF and HTML into Markdown for the press. Together with the Garden this means content can enter as a vault, a Word file, a scraped page, a web paste or an API call and leave as the same typeset result.

---

## 9. How the work is engineered

### 9.1 The laws

The repository carries a short list of non-negotiable rules for both humans and agents:

1. **No backward compatibility** (pre-release; no shims, no legacy aliases). *The Golden Rule.*
2. **DRY:** reuse before you write.
3. **`.astro` files hold no logic**, only declarative layout. Business logic lives in TypeScript classes and helpers.
4. **Vertical-slice modules**, referenced through `@modules/`, never relative climbs.
5. **`src/` stays minimal**; application code lives in `modules/`.
6. **`// @agents lock true`** marks code that needs explicit permission to change.
7. **Every fatal error gets a documentation page** on stnd.build.
8. **Verify with `pnpm build`**; secrets never in `wrangler.toml`.

The boundary rules (no cross-module imports between sibling features, for example) are not merely conventions: they are enforced by **dependency-cruiser** on every build.

### 9.2 Documentation as the source of truth

A single root README is the entry point for humans and AI agents alike; `CLAUDE.md`, `AGENTS.md` and `GEMINI.md` exist only because tools auto-load those filenames and they all point back to it. Rules: document only what exists (verify in code first), update docs in the same change as behavior, one continuous line per paragraph so files render correctly in Obsidian, and English for everything committed.

The repository **opens as an Obsidian vault**: open the repo in Obsidian and you see the docs (Markdown only) rather than the code. Writing `- [ ]` in a project README rolls up into a live **project board** in the root README (Obsidian Bases tables for projects, packages, audit queue and books, and Tasks-plugin queues by priority). Inline fields carry the metadata (`[priority:: 1-5]` for urgency, `[token_scale:: 1-5]` for expected AI effort, `[created::]`, `[area::]`), and every README has audit frontmatter (`last_audited`, `audit_interval_days`, `next_audit`, `audit_priority`) so overdue reviews sort themselves to the top. Context lives *with* the code, but you see it all in one place.

### 9.3 Measuring instead of assuming

The project records its workarounds with a re-test protocol and the date last verified, and it has retired workarounds only after measuring. A concrete example: two Astro 7 workaround plugins in `@stnd/core` were removed on 2026-08-07 after building each app from a clean `dist` with and without them and diffing the artifacts (39 identical client chunks for the Garden, 78 identical prerendered pages for stnd.build). The write-up notes that neither upstream changelog mentioned the fix; only the empirical test found it, and that a green build alone is *not* proof, because the Astro 7 client-build failure mode exits 0 while emitting nothing.

Active, documented workarounds include: an injected-route `getCollection` returning empty in dev (worked around with a global vault singleton), Vite dependency-optimization races under `workerd` (a pre-declaring plugin shipped from `@stnd/cloudflare`), theme SCSS being compiled as plain CSS by LightningCSS, and the requirement that root `pnpm.overrides` pin `astro`, `vite`, `svelte` and `@cloudflare/vite-plugin` together (a stale override fails with an unhelpful esbuild error; loose peers can silently install two Astro copies).

### 9.4 Release engineering

Packages are versioned and released by automation (changesets-style version bumps land as `chore(release)` commits), published to npm through Trusted Publishing (OIDC, no stored token), with a documented naming migration to npm-safe package names (`@stnd/loader-vault`, `@stnd/loader-notion`). The Obsidian plugins are synchronized to standalone repositories by workflow. Build times are 7–10 seconds across all four main apps, which is why an experimental incremental-build option was measured and deliberately shelved.

### 9.5 The pace and the method

The history is 3,178 commits over about ten months, beginning 2025-11-27. Authorship is mixed and worth stating plainly: roughly 2,080 commits are under the author's two identities, about 1,000 come from AI coding agents and about 85 from release automation. The working model is explicit in the README: a duo in which the human brings vision and the "what if", and the agent brings order, catches spirals and keeps the laws. Conversation may be in French, while everything committed is in English. A rule against *naming spirals* ("one product, the Garden; `::` names chapters, never products") is itself a process guard.

---

## 10. Potential, roadmap and honest gaps

### 10.1 What this demonstrates

- **A full vertical, end to end:** typographic design system, content pipeline, edge application, authentication, payments, moderation, AI, a native-feeling desktop plugin, documentation site and build tooling. All designed by one person with AI collaboration.
- **A distinctive product position:** anonymous, zero-friction, beautiful publishing with a file-over-app promise and an anti-engagement, anti-slop stance. It sits between pastebins (ugly), blogging platforms (heavy) and digital-garden tools (technical).
- **A reusable asset:** `@stnd/*` is already a framework other sites and apps use (Garden, stnd.build, portfolio and others in the repo), with a scaffold CLI so a new site can start in a minute.
- **An unusually rigorous engineering culture for its size:** architectural boundaries enforced in the build, errors that link to documentation, a docs corpus that cannot drift (generated from source), audit cadences, and empirical retesting of workarounds.
- **Cost efficiency by design:** an edge-native architecture aimed at 10,000 users for under $200 per month.

### 10.2 Product potential

| Direction | Why it is plausible |
| :--- | :--- |
| **Client-delivery galleries for photographers and designers** | Gallery mode, zero-crop grids, lightbox, batch ZIP download, custom domains and password gates already exist; positioned against WeTransfer and cloud folders |
| **A "publish from Obsidian" service** | The plugin, bulk-publish confidence features and custom domains cover the whole flow; the pain of Obsidian Publish's cost and constraints is well known |
| **Personal sites and digital gardens with real design** | Profile note, six temperaments, per-note token overrides, RSS and a semantic network |
| **Team or family sharing** | Unlisted links, short URLs, deep links to a passage, export |
| **Standard as a framework** | Scaffold templates (garden, blog, landing), a Manual, an npm release pipeline, and a plan to freeze the framework and distribute it under the `stnd` scope |
| **Consulting or portfolio proof** | A published spec site whose landing page audits itself, plus a working product, is a strong artifact of design-engineering judgment |

### 10.3 What is open (from the project's own boards)

**Standard Garden**

- The homepage "door" polish and production ops are the remaining stated ~15–20%; the core loop is solid and live.
- A `garden-launcher: false` profile key to let a custom-domain owner hide the command palette from visitors.
- One real-device FaceID / TouchID validation of passkeys (code complete in `@stnd/account`).
- A tariff strategy: the paid plan exists and Stripe is configured, but pricing and break-even have not been decided.
- A possible MVP simplification: publish only from Obsidian and anonymous paste for now, pausing the web editor.
- A "Bear-like" software-style theme; a fuller theme review after dependency updates.
- Phase 3 ideas explicitly parked: Telegram bot, email gateway, iOS share sheet, AI profile auto-clustering, rich-text editor. Generative-AI writing is listed as *the anti-mission*.

**stnd.build**

- Audit remaining private or unpublished Manual pages and flip those meant to be public.
- Publish guides for the Garden and the Mac app.
- Expand the thin package READMEs (`@stnd/art`, `@stnd/dom`, `@stnd/workshop`, `@stnd/views`, `@stnd/ai`).

**Framework**

- Define the preset matrix (core vs curated presets).
- Fold `@stnd/views` into the launcher package, or rename it; rename `@stnd/modules` since it holds the library of drop-in features while the mechanism lives in core.
- Merge the two token definitions (SCSS in `@stnd/styles` and `theme-tokens.js`) into one source.
- Split projects out of the monorepo, freeze the framework and publish it on npm.

### 10.4 Known gaps and documentation drift

Stated for transparency; these were found while verifying this document.

| Topic | What the documentation says | What the code shows today |
| :--- | :--- | :--- |
| Garden modules | "21 modules" (Garden README) | 25 module folders |
| Database migrations | "10 migrations (0000–0009)" (Garden README) | 6 migration files (`0000`–`0005`) in `src/migrations`; the README also refers to migrations 0008 (rate limits) and 0009 (seed showcase) that are not present as files |
| Number of themes | "34 native themes" (stnd.build landing and Manual) | 27 theme folders in `packages/themes` (26 with `tokens.yaml`); the Obsidian plugin's "27 themes" matches the code |
| Test counts | "31/31" in an older README note | 110 tests in 13 files pass today |
| Framework packages | Packages listed as importable | `packages/views`, `packages/ai` and `packages/loader` (root) have no `package.json` and are not yet publishable; `@stnd/views` is not imported anywhere |
| Users | Product is live and in production | Zero external users; the Garden is being dogfooded (a stated fact in the README, and the reason some behavior changes were shipped without a migration path) |
| Live demo copy | stnd.build's landing mentions "Astro 5 SSR" in the CLI section | The apps run Astro 7.x |

None of these affects the core claims, but they are the kind of drift the project's own audit cadence exists to catch.

### 10.5 A short assessment

The most credible strengths are (1) a coherent thesis that is enforced structurally (norms, tokens, boundaries, build-time failures) rather than merely described; (2) a working, deployed, tested end-to-end product; and (3) documentation that is treated as part of the system. The most credible risks are (1) that the surface area (framework, product, plugin, apps, philosophy) is large relative to a single maintainer; (2) that the audience side (users, distribution, pricing) is the least-developed part; and (3) the drift between documentation and code that the table above shows. The project's own diagnosis matches: the remaining work is less about inventing Standard and more about *the door* — visibility, onboarding polish and a decided business model.

---

## 11. Appendix

### 11.1 Lexicon

| Term | Meaning |
| :--- | :--- |
| **Standard** | The structure: framework, norms, care dashboard |
| **Garden** | The publication layer; also the single product name |
| **Vault** | The substrate: plain files you own |
| **Atelier** | The local studio side of the Obsidian plugin (also the name of the author's vault) |
| **Temperament** | A curated visual preset (Humanist, Book, Frank, Calm, Documentation, Occult, plus E-Ink and Dyslexia) |
| **Annual** | An anonymous note; lives 7 days |
| **Perennial** | A note in an account; does not expire |
| **Compost** | The daily deletion pipeline for expired notes |
| **Mycelium** | Backlinks and semantic related notes: reads everything, writes nothing |
| **Hyphe** | The read-only AI librarian |
| **Plant / Uproot / Tend / Harvest / Prune** | Publish / unpublish / sync all / pull from web / clean up |
| **The Gate** | The command palette (`Cmd/Ctrl+K` or `::`) |
| **Profile note** | The root note (`permalink: "/"`) that defines a garden's home and defaults |
| **Slice / module** | A self-contained feature folder with a manifest |
| **Hook zone** | A named extension point that modules publish to |
| **Graft** | The floating selection toolbar and the actions contributed to it |

### 11.2 Canonical note frontmatter (as accepted by the Garden)

```yaml
title: "My Note Title"
description: "A concise summary for RSS feeds and social cards."
permalink: "my-custom-slug"          # "/" marks the profile note
created: 2026-09-19
modified: 2026-09-24
visibility: public                    # public | unlisted | private
publish: true                         # true | false | a date (scheduled)
cover: "/images/cover.jpg"
theme: forest
lang: fr                              # drives locale typography
# any custom key is a design token: key === CSS variable
color-accent: "#C03A17"
```

Profile-note keys: `garden-domain`, `garden-brand`, `garden-favicon`, `garden-avatar`, `garden-display-name`, `garden-launcher`, `garden-mycelium`, plus `mycelium: false` to opt out of the public network.

### 11.3 Selected `::` commands

`::login` `::api` `::share` `::export` `::export-with-attachments` `::export-my-garden` `::resume` `::raw` `::help` `::my-notes` `::ask` `::hyphe` `::cite` `::highlight`; and in-content directives `::hero`, `::screen`, `::screen full … ::end`, `::download`, `::list`, `::excerpt`.

### 11.4 Where to look in the repository

| I want to see… | Go to |
| :--- | :--- |
| The single entry point and the project board | `README.md` |
| The Garden's status, history and open tasks | `apps/stnd.gd/README.md` |
| Each Garden module's contract | `apps/stnd.gd/modules/*/README.md` |
| The framework map and package registry | `packages/README.md` |
| The module manifest schema and hooks | `packages/modules/README.md`, `packages/core/README.md` |
| The design system | `packages/styles/README.md`, `packages/themes/README.md` |
| The Manual's sources | `apps/stnd.build/modules/manual/content/` |
| The Guide's sources | `apps/stnd.gd/modules/guide/content/` |
| The Obsidian plugin | `apps/obsidian-standard-garden/` |
| Architecture decisions and chronology | `apps/stnd.build/modules/manual/content/philosophy/history-and-decisions.md` |

### 11.5 Live addresses

- **https://stnd.build** — the framework's public site and the Manual
- **https://standard.garden** — Standard Garden (short domain `stnd.gd` redirects)
- **https://standard.garden/guide** — the Gardener's Guide

> *"A well-made tool doesn't apologize for its purpose. It simply serves it with quiet dignity."*
