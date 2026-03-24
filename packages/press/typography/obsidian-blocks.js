/**
 * Typography Plugin: Obsidian Blocks
 *
 * Suppresses Obsidian-only code block languages that have no web equivalent.
 * Returns an empty string for dataview, base, tasks, etc. so they vanish
 * from the rendered output instead of appearing as raw code blocks.
 *
 * @plugin typography-obsidian-blocks
 * @stage markdown
 */

const OBSIDIAN_LANGS = new Set([
  "dataview",
  "dataviewjs",
  "base",
  "tasks",
  "tracker",
  "excalidraw",
  "kanban",
  "mermaid-gantt",
]);

export function markdownPlugin(md) {
  const defaultFence =
    md.renderer.rules.fence ||
    function (tokens, idx, opts, env, self) {
      return self.renderToken(tokens, idx, opts);
    };

  md.renderer.rules.fence = function (tokens, idx, opts, env, self) {
    const lang = tokens[idx].info.trim().toLowerCase();
    if (OBSIDIAN_LANGS.has(lang)) return "";
    return defaultFence(tokens, idx, opts, env, self);
  };
}

export const detect = () => true;

export const metadata = {
  name: "Obsidian Blocks",
  id: "typography-obsidian-blocks",
  description:
    "Suppresses Obsidian-only code block languages (dataview, base, tasks, etc.)",
  version: "1.0.0",
  stage: "markdown",
  priority: 5,
  locale: "all",
};
