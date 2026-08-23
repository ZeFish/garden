/**
 * Typography Plugin: Wikilinks
 *
 * Handles [[wikilinks]] in markdown, resolving them against valid links
 * found in the garden.
 *
 * **Syntax**:
 * - [[note-slug]] → <a href="/NANO_ID" class="internal-link">note-slug</a>
 * - [[note-slug|Display Name]] → <a href="/NANO_ID" class="internal-link">Display Name</a>
 */

import { slugify, parseWikilinks } from "@stnd/utils";

export function markdownPlugin(md) {
  function processWikiLinks(state) {
    const blockTokens = state.tokens;
    // The environment passed to parser.render is available here
    const validLinks = state.env.validLinks || new Map();
    const privateLinks = state.env.privateLinks || new Set();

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
        const matches = parseWikilinks(text);

        if (matches.length === 0) {
          j++;
          continue;
        }

        const newTokens = [];
        let lastIndex = 0;

        matches.forEach((m) => {
          // Text before link
          if (m.index > lastIndex) {
            const textToken = new state.Token("text", "", 0);
            textToken.content = text.substring(lastIndex, m.index);
            newTokens.push(textToken);
          }

          // Resolve target and anchor (#section)
          const hashIdx = m.target.indexOf("#");
          const noteTarget = hashIdx !== -1 ? m.target.slice(0, hashIdx) : m.target;
          const anchor = hashIdx !== -1 ? m.target.slice(hashIdx + 1) : "";

          const targetSlug = noteTarget
            ? noteTarget
                .split("/")
                .map((s) => slugify(s))
                .filter(Boolean)
                .join("/")
            : "";
          const anchorSlug = anchor ? slugify(anchor) : "";
          const resolvedBasePath = targetSlug ? validLinks.get(targetSlug) : "";
          const resolvedPath =
            targetSlug && resolvedBasePath
              ? (anchorSlug ? `${resolvedBasePath}#${anchorSlug}` : resolvedBasePath)
              : (!targetSlug && anchorSlug ? `#${anchorSlug}` : undefined);

          if (resolvedPath) {
            // Internal Link
            const linkOpen = new state.Token("link_open", "a", 1);
            linkOpen.attrs = [
              ["href", resolvedPath],
              ["class", "internal-link"],
              ["data-slug", targetSlug || anchorSlug],
            ];
            newTokens.push(linkOpen);

            const linkText = new state.Token("text", "", 0);
            linkText.content = m.display;
            newTokens.push(linkText);

            const linkClose = new state.Token("link_close", "a", -1);
            newTokens.push(linkClose);
          } else if (privateLinks.has(targetSlug)) {
            // Private target: render as plain text only (no link, no broken link decoration)
            const linkText = new state.Token("text", "", 0);
            linkText.content = m.display;
            newTokens.push(linkText);
          } else {
            // Broken Link or Unresolved
            const spanOpen = new state.Token("html_inline", "", 0);
            spanOpen.content = `<span class="broken-link" title="Broken link: ${targetSlug}">`;
            newTokens.push(spanOpen);

            const linkText = new state.Token("text", "", 0);
            linkText.content = m.display;
            newTokens.push(linkText);

            const spanClose = new state.Token("html_inline", "", 0);
            spanClose.content = "</span>";
            newTokens.push(spanClose);
          }

          lastIndex = m.index + m.length;
        });

        // Remaining text after last link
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

  md.core.ruler.after("inline", "wikilinks", processWikiLinks);
}

export const detect = () => true;

export const metadata = {
  name: "Wikilinks",
  id: "typography-wikilinks",
  description: "Handles [[wikilinks]] and resolves them against the garden",
  version: "1.0.0",
  stage: "markdown",
  priority: 14, // Run before tags
  locale: "all",
};
