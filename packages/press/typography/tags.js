/**
 * Typography Plugin: Tags
 *
 * Wraps #tags in HTML spans for styling and interaction.
 *
 * **Syntax**:
 * - `#tag` → `<span class="tag" data-tag="tag">#tag</span>`
 * - `#nested/tag` → `<span class="tag" data-tag="nested/tag">#nested/tag</span>`
 *
 * **Why this matters**: Tags are semantic markers. Wrapping them in spans
 * allows for:
 * - Visual styling (color, background)
 * - Click interaction (filter by tag)
 * - Mycelium connections (related notes by tag)
 *
 * **Tag format**: Alphanumeric, hyphens, underscores, and forward slashes
 * for hierarchical tags (#work/projects/2024)
 *
 * @plugin typography-tags
 * @stage markdown
 */

/**
 * Markdown-it plugin function
 * Integrates with markdown-it parser as a core.ruler
 */
export function markdownPlugin(md) {
  // Tags must be preceded by whitespace or start of line (not inside words, URLs, or wikilinks)
  const tagRegex = /(?<=\s|^)(#([a-zA-Z\u00C0-\u024F\u1E00-\u1EFF][a-zA-Z0-9_\u00C0-\u024F\u1E00-\u1EFF\/-]*))/gu;

  function processTextToken(state) {
    const blockTokens = state.tokens;
    for (let i = 0; i < blockTokens.length; i++) {
      const blockToken = blockTokens[i];
      if (blockToken.type !== "inline" || !blockToken.children) continue;

      const tokens = blockToken.children;
      let j = 0;

      while (j < tokens.length) {
        const token = tokens[j];
        if (token.type !== "text") {
          j++;
          continue;
        }

        const text = token.content;
        const matches = [];
        let match;
        tagRegex.lastIndex = 0;

        while ((match = tagRegex.exec(text)) !== null) {
          matches.push({
            tag: match[1],
            name: match[2],
            index: match.index,
            length: match[1].length,
          });
        }

        if (matches.length === 0) {
          j++;
          continue;
        }

        const newTokens = [];
        let lastIndex = 0;

        matches.forEach((m) => {
          // Text before tag
          if (m.index > lastIndex) {
            const textToken = new state.Token("text", "", 0);
            textToken.content = text.substring(lastIndex, m.index);
            newTokens.push(textToken);
          }

          // Tag opening span
          const spanOpen = new state.Token("html_inline", "", 0);
          spanOpen.content = `<span class="tag" data-tag="${m.name}">`;
          newTokens.push(spanOpen);

          // Tag text
          const tagText = new state.Token("text", "", 0);
          tagText.content = m.tag;
          newTokens.push(tagText);

          // Tag closing span
          const spanClose = new state.Token("html_inline", "", 0);
          spanClose.content = "</span>";
          newTokens.push(spanClose);

          lastIndex = m.index + m.length;
        });

        // Remaining text after last tag
        if (lastIndex < text.length) {
          const textToken = new state.Token("text", "", 0);
          textToken.content = text.substring(lastIndex);
          newTokens.push(textToken);
        }

        tokens.splice(j, 1, ...newTokens);
        j += newTokens.length;
      }
    }
  }

  // Ensure tag-wrapper runs after wikilinks
  md.core.ruler.push("tag-wrapper", processTextToken);
}

export const detect = () => true;

export const metadata = {
  name: "Tags",
  id: "typography-tags",
  description: "Wraps #tags in HTML spans for styling and interaction",
  version: "1.0.0",
  stage: "markdown",
  priority: 15,
  locale: "all",
};
