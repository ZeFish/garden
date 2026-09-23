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

const LAYOUT_KEYWORDS = new Set([
  "full-bleed",
  "breakout",
  "hero",
  "full",
  "editorial",
  "feature",
]);

function extractLayoutAndAlt(rawOption, defaultAlt) {
  if (!rawOption) {
    return { alt: defaultAlt, layoutClass: null };
  }

  const trimmed = rawOption.trim();
  if (LAYOUT_KEYWORDS.has(trimmed.toLowerCase())) {
    return { alt: defaultAlt, layoutClass: trimmed.toLowerCase() };
  }

  const parts = trimmed
    .split(/[|,]/)
    .map((p) => p.trim())
    .filter(Boolean);

  let layoutClass = null;
  const altParts = [];

  for (const part of parts) {
    if (!layoutClass && LAYOUT_KEYWORDS.has(part.toLowerCase())) {
      layoutClass = part.toLowerCase();
    } else {
      altParts.push(part);
    }
  }

  const alt = altParts.length > 0 ? altParts.join(" ") : defaultAlt;
  return { alt, layoutClass };
}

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
          const { alt, layoutClass } = extractLayoutAndAlt(match[2], lastSegment);

          matches.push({
            raw: match[0],
            src,
            alt,
            layoutClass,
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
          const attrs = [
            ["src", m.src],
            ["alt", m.alt],
          ];
          if (m.layoutClass) {
            attrs.push(["class", m.layoutClass]);
          }
          imgToken.attrs = attrs;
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

  // Tag wrapping paragraphs if they contain a layout-modified image
  function tagParagraphsWithLayout(state) {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "paragraph_open") {
        const next = tokens[i + 1];
        if (next && next.type === "inline" && next.children) {
          for (const child of next.children) {
            if (child.type === "image" && child.attrs) {
              const classAttr = child.attrs.find((a) => a[0] === "class");
              if (classAttr && classAttr[1]) {
                tokens[i].attrJoin("class", classAttr[1]);
              }
            }
          }
        }
      }
    }
  }

  // Standard markdown image layout parser ![alt|full-bleed](src)
  const defaultImageRender =
    md.renderer.rules.image ||
    function (tokens, idx, options, env, self) {
      return self.renderToken(tokens, idx, options);
    };

  md.renderer.rules.image = function (tokens, idx, options, env, self) {
    const token = tokens[idx];
    const alt = token.content || "";
    if (alt && !token.attrGet("class")) {
      const { alt: cleanAlt, layoutClass } = extractLayoutAndAlt(alt, alt);
      if (layoutClass) {
        token.attrSet("class", layoutClass);
        token.attrSet("alt", cleanAlt);
        token.content = cleanAlt;
        if (token.children && token.children[0]) {
          token.children[0].content = cleanAlt;
        }
      }
    }
    return defaultImageRender(tokens, idx, options, env, self);
  };

  // Run after inline parsing
  md.core.ruler.after("inline", "obsidian-images", processObsidianImages);
  md.core.ruler.after("obsidian-images", "layout-image-paragraphs", tagParagraphsWithLayout);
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
