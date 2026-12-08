---
title: "Migrating from Obsidian Publish, Quartz, or Digital Garden"
aliases: []
created: 2026-12-08
modified: 2026-12-08
mode: read
description: "Move an existing Obsidian vault to Standard Garden without rewriting your notes."
permalink: "publish/migration"
publish: true
tags: []
theme:
type: note
visibility: public
order: 60
---

# Migrating to Standard Garden

If you already publish from Obsidian with **Obsidian Publish**, **Quartz**, or the **Obsidian Digital Garden** plugin, your vault is already 90% ready. Standard Garden reads plain Obsidian Markdown — wikilinks, embeds, callouts, footnotes, and YAML frontmatter — without requiring a static site generator or a build pipeline.

---

## From Obsidian Publish

Standard Garden uses the exact same `publish: true` frontmatter property as Obsidian Publish.

1. Install the [Standard Garden plugin](/guide/publish/obsidian) and connect your account.
2. Keep your existing `publish: true` notes and `permalink:` values as they are.
3. Set `permalink: /` on the note you want as your homepage.
4. Click **Sync all published** in the Garden panel to upload your notes and referenced images.
5. If you use a custom domain (Pro), point your DNS to Standard Garden in **Account Settings → Custom Domain** once you have previewed your site.

---

## From Quartz

Quartz relies on a GitHub repository and a static build step. With Standard Garden, your vault stays local and publishes directly from Obsidian (or via the `@stnd/garden` CLI).

- **Visibility:** notes with `publish: true` are published; notes with `draft: true` or `publish: false` stay strictly local.
- **Wikilinks & assets:** standard `[[wikilinks]]`, aliases (`[[Note|Display]]`), and `![[image.jpg]]` embeds resolve automatically.
- **Custom styling:** instead of maintaining custom SCSS in a Quartz fork, pick one of the built-in themes (`theme: humanist`, `editorial`, `documentation`, etc.) or add a `css` code block to your root note (`permalink: /`).

---

## From the Obsidian Digital Garden plugin

The community Digital Garden plugin uses `dg-*` frontmatter keys and deploys through GitHub + Vercel.

| Digital Garden plugin | Standard Garden |
|---|---|
| `dg-publish: true` | `publish: true` |
| `dg-home: true` | `permalink: /` |
| `dg-permalink: my-slug` | `permalink: my-slug` |
| `dg-hide: true` | `visibility: unlisted` |

Once those keys are updated on the notes you want to bring over, sync from the Garden panel — no GitHub repository or Vercel deployment needed.

---

## Your files stay yours

Standard Garden never modifies your prose or locks your vault into a proprietary format. Your local folder remains the source of truth, and you can export all published notes and attachments as a single ZIP anytime from **Account Settings → Advanced** or `::export-my-garden`.

## See Also

- [Obsidian: Connect & Publish](/guide/publish/obsidian)
- [How Syncing Works](/guide/publish/sync)
- [Frontmatter Reference](/guide/style/frontmatter)
