# Garden

The fastest way from thought to a beautiful URL. Paste text (or a roll of photos) and get a clean page in seconds. Everything is defined in your own files, shaped by the [Standard](https://github.com/ZeFish/Standard) design system.

- **`apps/stnd.gd`** — the Garden service (Astro on Cloudflare).
- **`apps/garden-cli`** — the command line: sync a folder of Markdown notes with your Garden, no editor needed.
- **`apps/obsidian-standard-garden`** — the Obsidian plugin, built on the same sync engine as the CLI.
- **`apps/obsidian-chisel`, `obsidian-standard-voice`, `obsidian-standard-archive`** — companion Obsidian plugins.
- **`packages/`** — the `@stnd/*` framework the Garden is built on.

Built in the open by [Francis Fontaine](https://github.com/ZeFish), with its full history.

```bash
pnpm install
pnpm --filter stnd-gd dev
```
