/**
 * Typography Plugin: Tasks
 *
 * GFM task-list checkboxes — `- [ ]` / `- [x]` — become a real (disabled)
 * checkbox instead of literal bracket text. Vanilla markdown-it doesn't
 * support this even though it's the exact same syntax GitHub, Obsidian, and
 * npm already render; without this plugin a task list shows as plain text
 * like `[ ] Do the thing`.
 *
 * Also recognizes Obsidian Dataview-style inline fields inside the item's
 * own text — `[priority:: 3]` — and tags them as small metadata badges
 * instead of leaving the double-colon syntax as raw bracket text. This
 * repo's own package READMEs already write their "Todo" sections exactly
 * this way (see packages/ui/README.md, packages/icon/README.md):
 *
 *   - [ ] **README is thin** — needs a pass [priority:: 3] [area:: framework]
 *
 * **Degrades gracefully**: in any renderer that doesn't load this plugin
 * (GitHub, Obsidian, npm, a bare markdown-it), the syntax is still plain,
 * readable text — `[ ]`/`[x]` reads as a checkbox-shaped note, `[key:: value]`
 * reads as a labeled aside. Nothing here is proprietary syntax; this plugin
 * only changes how two already-common conventions get rendered.
 *
 * @plugin typography-tasks
 * @stage markdown
 */

const TASK_RE = /^\[([ xX])\]\s+/;
const FIELD_RE = /\[([a-zA-Z_][\w-]*)::\s*([^\]]+)\]/g;

/** Checkbox rendering — must run before field-tagging so a field inside an
 *  unchecked/checked item's own text still gets tagged afterward. */
function addCheckboxes(state) {
  const tokens = state.tokens;
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type !== "list_item_open") continue;

    // markdown-it always emits paragraph_open + inline for a list item's
    // first block, even in a "tight" list — paragraph_open/close are just
    // marked .hidden so the renderer skips the <p> tags. The inline token
    // carrying the item's actual text is therefore always two slots ahead.
    const inline = tokens[i + 2];
    if (!inline || inline.type !== "inline" || !inline.children?.length) continue;

    const first = inline.children[0];
    if (first.type !== "text") continue;

    const match = TASK_RE.exec(first.content);
    if (!match) continue;

    first.content = first.content.slice(match[0].length);
    tokens[i].attrJoin("class", "task-list-item");

    const checkbox = new state.Token("html_inline", "", 0);
    checkbox.content = `<input type="checkbox" disabled${match[1].toLowerCase() === "x" ? " checked" : ""}> `;
    inline.children.unshift(checkbox);
  }
}

/** `[key:: value]` anywhere in inline text → a small tagged badge. */
function tagFields(state) {
  for (const token of state.tokens) {
    if (token.type !== "inline" || !token.children) continue;

    const children = token.children;
    for (let j = 0; j < children.length; j++) {
      const child = children[j];
      if (child.type !== "text") continue;

      FIELD_RE.lastIndex = 0;
      if (!FIELD_RE.test(child.content)) continue;

      const newTokens = [];
      let lastIndex = 0;
      FIELD_RE.lastIndex = 0;
      let match;
      while ((match = FIELD_RE.exec(child.content)) !== null) {
        if (match.index > lastIndex) {
          const text = new state.Token("text", "", 0);
          text.content = child.content.slice(lastIndex, match.index);
          newTokens.push(text);
        }

        const open = new state.Token("html_inline", "", 0);
        open.content = `<span class="task-field" data-field="${match[1]}">`;
        newTokens.push(open);

        const label = new state.Token("text", "", 0);
        label.content = `${match[1]}: ${match[2].trim()}`;
        newTokens.push(label);

        const close = new state.Token("html_inline", "", 0);
        close.content = "</span>";
        newTokens.push(close);

        lastIndex = match.index + match[0].length;
      }
      if (lastIndex < child.content.length) {
        const text = new state.Token("text", "", 0);
        text.content = child.content.slice(lastIndex);
        newTokens.push(text);
      }

      children.splice(j, 1, ...newTokens);
      j += newTokens.length - 1;
    }
  }
}

export function markdownPlugin(md) {
  md.core.ruler.push("stnd-tasks", addCheckboxes);
  md.core.ruler.push("stnd-task-fields", tagFields);
}

export const detect = () => true;

export const metadata = {
  name: "Tasks",
  id: "typography-tasks",
  description: "Renders GFM task-list checkboxes and Dataview-style inline fields",
  version: "1.0.0",
  stage: "markdown",
  priority: 20,
  locale: "all",
};
