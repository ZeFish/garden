---
title: rss module
last_audited: 2026-09-13
publish: false
---

# rss module

RSS 2.0 feed of Francis's published vault articles.

## Responsibilities

- Provide `/rss.xml` — one `<item>` per vault note under `vault/Atelier/Carriere/Articles/` that is tagged `article`, `visibility: public`, and has a `publish` date already in the past.
- Resolve each item's description via a fallback chain: explicit `description` frontmatter → text before an `::excerpt` marker → first paragraph (both via `@stnd/utils/excerpt`'s `createExcerpt`), capped at ~300 characters at a word boundary.
- Attach an `<enclosure>` only when the body contains a directly-usable `![alt](https://...)` image — Obsidian `![[embed]]` targets have no public URL in this app and are skipped rather than fabricated.

## Entrypoints

- Manifest: `index.module.js`
- Route: `routes/rss.xml.ts` (thin HTTP adapter, `prerender = true`)
- Feed logic: `lib/build-feed.js`

## Notes

- Sourced from `vault/Atelier/Carriere/Articles/` via `@stnd/loader-vault` (registered as the `articles` collection in `src/content.config.ts`, scoped to that one folder — **not** the whole vault, and **not** the D1-backed `notes` collection). Scoping the loader's `path` to just this folder (rather than `vault/Atelier`, ~5,200 published notes) keeps `astro dev`/`astro build` content sync to a handful of files instead of minutes of scanning.
- `prerender = true` is required: the vault loader reads local markdown with `node:fs`, which only exists at `astro build`/`astro dev` time. The route reads via `getCollection("articles")` (`astro:content`), not the `@stnd/loader-vault` `vault` singleton — the Cloudflare adapter executes prerendered routes in an isolated Workerd sandbox that doesn't share `globalThis` with the Node build process, so the singleton (`vault.entries`) times out there. `getCollection` reads Astro's serialized content store instead, which does ship into that sandbox. (The loader package's documented `getCollection` limitation for injected routes is dev-mode only — this route only ever runs at build time.)
- Independent of `modules/user-feed` (`/feed/@username`, D1-backed, per-Garden-user notes). This feed is specifically Francis's own vault-authored articles.
- A future date in `publish` still publishes the note site-wide (repo-wide convention), but this feed's own `isFeedArticle()` filter excludes it from the RSS enumeration until that date passes.
