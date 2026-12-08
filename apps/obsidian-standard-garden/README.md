---
title: Standard Garden (Obsidian)
aliases:
  - obsidian-standard-garden
created: 2026-06-01
modified: 2026-12-08
maturity: tree
mode: read
publish: false
status: active
tags:
  - project
  - obsidian
  - garden
theme: maker
type: project
visibility: private
---

# Standard Garden

A publishing plugin built for **digital gardens** and quiet personal websites. Turn any Obsidian note into a fast, typeset web page in seconds, with no static site generator, no config files, and your vault kept as the source of truth.

> **Garden vs. Chisel:** **Standard Garden** publishes notes to `standard.garden`. **Chisel** is an optional, independent companion plugin focused purely on local writing and reading comfort — neither requires the other.
> **Shared vaults & Git:** Your API key is stored in `.obsidian/plugins/standard-garden/data.json`. If you sync or share your vault via Git, add that file to `.gitignore` (and rotate your key anytime via `::api` on `standard.garden`).

![Standard Garden panel in Obsidian with humanist theme and Mycelium related notes](assets/screenshots/01-hero-humanist-obsidian.png)

## What you can build with it

- **Your own corner of the web:** Turn any note (`permalink: /`) into [your homepage](https://standard.garden/guide/style/your-garden), hosted on a free garden like [standard.garden/@utopie](https://standard.garden/@utopie) or your own custom domain like [francisfontaine.com](https://francisfontaine.com). Publish essays, field notes, recipes, or photo series, with each note choosing [its own look](https://standard.garden/guide/style/themes).
- **A living garden, not a feed:** Plant rough seeds, come back to revise them months later, and let [backlinks and Mycelium](https://standard.garden/guide/explore/mycelium) connect your ideas across independent gardens without an algorithm in the middle.
- **Zero pipeline to babysit:** Write in Obsidian on desktop or mobile, click once, and your page is live ([how syncing works](https://standard.garden/guide/publish/sync)). If you ever leave, export your entire garden as a zip of markdown files.

## Start in 3 steps

1. Install **Standard Garden** from Obsidian **Settings -> Community plugins** (or open [obsidian://show-plugin?id=standard-garden](obsidian://show-plugin?id=standard-garden)).
2. Click the four-square Garden icon in the left ribbon and sign in through your browser (no API key to paste).
3. Open a note, click the Garden mark in the note header, and confirm. Your note is live on [standard.garden](https://standard.garden) (or your own domain).

## Why Standard Garden

Four simple rules guide the whole project:

- **Beauty is default.** Pick a [theme](https://standard.garden/guide/style/themes) (`theme: humanist`, `academic`, `mono`, etc.) or adjust typography per note right from [frontmatter](https://standard.garden/guide/style/frontmatter) so technical notes and weekend stories do not have to wear the same clothes. Inside Obsidian, visual mirroring is strictly opt-in (off by default, so enabling the plugin never changes your vault's look).
- **Friction is the enemy.** Publishing, updating, and unpublishing happen inside Obsidian in one click. Right-click any folder to ignore it. See the [Obsidian plugin guide](https://standard.garden/guide/publish/obsidian).
- **The file is yours.** Inspired by Kepano's [file over app](https://stephango.com/file-over-app), your vault stays the source of truth and the garden only holds a published copy. Export your entire garden as a zip of markdown files anytime.
- **Sustainable by architecture.** Fast edge-rendered pages, zero ads, zero trackers, and no algorithmic feed. Read [The Three Respects](https://standard.garden/guide/why/three-respects) and [The Manifesto](https://standard.garden/guide/why/manifesto).

## Honest limits

- Requires a free account (email code or Google) to publish from Obsidian, or paste any note anonymously on [standard.garden](https://standard.garden) (expires after 7 days).
- It is a hosted service. The Obsidian plugin is open source; the hosted backend is not.
- Free tier includes unlimited notes and 1 GB of attachment storage. Optional Pro tier adds custom domains, private or password-protected notes, and 25 GB of storage.

## Screenshots

| Same note on the web | Per-note typography (`documentation`) |
| --- | --- |
| ![Published note on standard.garden with humanist theme](assets/screenshots/02-published-online-humanist.png) | ![1967 Ski-Doo note in documentation theme inside Obsidian and online](assets/screenshots/03-per-note-theme-documentation.png) |

| Safe by default before publishing | Sync preview table |
| --- | --- |
| ![Publish confirmation modal with Public, Unlisted, and Private choices](assets/screenshots/04-safe-by-default-publish.png) | ![Sync preview modal with status icons and note actions](assets/screenshots/05-sync-preview-table.png) |

## Examples & full documentation

- **Live gardens:** [francisfontaine.com](https://francisfontaine.com) (custom domain) · [standard.garden/@utopie](https://standard.garden/@utopie) (free garden)
- **Plugin commands & frontmatter reference:** [standard.garden/guide/publish/obsidian-reference](https://standard.garden/guide/publish/obsidian-reference)
- **Full guide:** [standard.garden/guide](https://standard.garden/guide)
- **Questions or bugs:** [Obsidian Forum thread](https://forum.obsidian.md/t/standard-garden-a-quiet-way-to-publish-obsidian-notes-typeset-per-note-safe-by-default-file-over-app/122314) · [GitHub Issues](https://github.com/ZeFish/obsidian-standard-garden/issues) · [hello@standard.garden](mailto:hello@standard.garden)

## License

See [LICENSE](LICENSE).
