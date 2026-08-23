/**
 * Typography Plugin: Obsidian Images
 *
 * Handles Obsidian image syntax `![[image.jpg]]` in markdown.
 * Converts it to a standard markdown-it image token so it gets rendered
 * as `<img src="image.jpg" alt="image.jpg">`.
 *
 * @plugin typography-images
 * @stage markdown
 */

export function markdownPlugin(md) {
  // Match ![[filename.ext]] or ![[filename.ext|Alt Text]] for image files only
  const imageRegex = /!\[\[([^\]|#]+\.(?:png|jpe?g|gif|webp|svg|avif))(?:\|([^\]]+))?\]\]/gi;

  function processObsidianImages(state) {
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
        imageRegex.lastIndex = 0;

        while ((match = imageRegex.exec(text)) !== null) {
          const src = match[1].trim();
          const lastSegment = src.split("/").pop() || src;
          matches.push({
            raw: match[0],
            src,
            alt: match[2] ? match[2].trim() : lastSegment,
            index: match.index,
            length: match[0].length,
          });
        }

        if (matches.length === 0) {
          j++;
          continue;
        }

        const newTokens = [];
        let lastIndex = 0;

        matches.forEach((m) => {
          // Text before image
          if (m.index > lastIndex) {
            const textToken = new state.Token("text", "", 0);
            textToken.content = text.substring(lastIndex, m.index);
            newTokens.push(textToken);
          }

          // Image token
          const imgToken = new state.Token("image", "img", 0);
          imgToken.attrs = [
            ["src", m.src],
            ["alt", m.alt],
          ];
          imgToken.content = m.alt;

          // Child text token for alt (required by markdown-it image renderer)
          const altToken = new state.Token("text", "", 0);
          altToken.content = m.alt;
          imgToken.children = [altToken];

          newTokens.push(imgToken);

          lastIndex = m.index + m.length;
        });

        // Remaining text after last image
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

  // Run after inline parsing
  md.core.ruler.after("inline", "obsidian-images", processObsidianImages);
}

export const detect = () => true;

export const metadata = {
  name: "Obsidian Images",
  id: "typography-images",
  description: "Transforms Obsidian ![[image.jpg]] syntax into img tags",
  version: "1.0.0",
  stage: "markdown",
  priority: 13, // Must run before wikilinks (which is priority 14)
  locale: "all",
};
