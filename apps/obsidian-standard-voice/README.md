# Standard Voice

Plugin Obsidian léger avec deux gestes simples :

1. **Nettoyer** (`Clean current note` / `Clean selection`) : transforme des transcriptions brutes ou des copier-collers de chat en Markdown Standard propre, en préservant le frontmatter YAML.
2. **Écouter** (`Read current note` / `Read selection`) : lit la note à voix haute via **ElevenLabs** (streaming par paragraphe + cache local par hash), avec une pilule verre utilisant les tokens `@stnd/styles` et un fallback Web Speech si aucune clé API n’est encore configurée.

## Commandes

```bash
pnpm --filter obsidian-standard-voice test
pnpm --filter obsidian-standard-voice build
```
