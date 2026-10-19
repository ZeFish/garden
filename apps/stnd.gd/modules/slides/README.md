---
title: Slides Module
last_audited: 2026-10-18
publish: false
---

# Slides Module

Interactive web presentation & slide deck viewer for notes with `type: slide`, `type: slides`, or `type: presentation`.

## Responsibilities

- Detect notes with slide/presentation frontmatter and override standard article rendering via the `note:render` pipeline.
- Split markdown content by horizontal rules (`---`) into individual responsive slides.
- Provide intelligent slide layouts (Cover, Split text+media, Comparison gallery, Hero).
- Supply keyboard, touch, and fullscreen navigation with progress tracking.
- Allow seamless toggling between slide presentation mode and full article reading mode (`?view=article`).

## Entrypoints

- Manifest: `index.module.js`
- Server hook: `server/slides-hook.ts`
- Astro layout: `layouts/SlideDeck.astro`
- Svelte interactive deck: `client/SlideDeckClient.svelte`
- Styles: `styles.css`
