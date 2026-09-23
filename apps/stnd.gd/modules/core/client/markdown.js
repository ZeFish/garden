import MarkdownIt from "markdown-it";

const md = new MarkdownIt({
  html: false,
  linkify: false,
  breaks: false,
});

// Custom renderer for images: transforms inline image markdown into a tidy thumbnail badge
md.renderer.rules.image = function (tokens, idx) {
  const token = tokens[idx];
  const src = md.utils.escapeHtml(token.attrGet("src") || "");
  const alt = md.utils.escapeHtml(token.content || token.attrGet("alt") || "");
  const altText = alt || "Image";
  return `<span class="inline-media-badge"><img src="${src}" alt="${alt}" class="log-media-thumb" loading="lazy" /> <span class="media-alt-label">${altText}</span></span>`;
};

// Custom renderer for links: open in new tab
md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const token = tokens[idx];
  token.attrPush(["target", "_blank"]);
  token.attrPush(["rel", "noopener noreferrer"]);
  token.attrPush(["class", "inline-log-link"]);
  return self.renderToken(tokens, idx, options);
};

/**
 * Format markdown title / log string into safe, readable HTML
 *
 * @param {string} raw - raw markdown title or log message
 * @returns {string} rendered HTML
 */
export function formatMarkdown(raw) {
  if (!raw) return "";
  let str = String(raw).trim();

  // Strip leading headers (#, ##, etc.)
  str = str.replace(/^#+\s+/, "");

  // Convert wikilinks [[Target|Alias]] -> Alias, [[Target]] -> Target
  str = str.replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1");

  return md.renderInline(str);
}

// Markdown parser for Hyphe chat responses with full paragraph, list, and link support
const hypheMd = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});

hypheMd.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const token = tokens[idx];
  const href = token.attrGet("href") || "";
  if (href.startsWith("http://") || href.startsWith("https://")) {
    token.attrPush(["target", "_blank"]);
    token.attrPush(["rel", "noopener noreferrer"]);
    token.attrPush(["class", "hyphe-link external-link"]);
  } else {
    token.attrPush(["class", "hyphe-link internal-link"]);
  }
  return self.renderToken(tokens, idx, options);
};

/**
 * Format Hyphe AI response into safe, beautifully rendered HTML
 *
 * @param {string} raw - raw markdown from Hyphe LLM
 * @returns {string} rendered HTML with clickable links and lists
 */
export function formatHypheResponse(raw) {
  if (!raw) return "";
  let str = String(raw).trim();

  // Resolve wikilinks [[slug|Title]] -> [Title](/slug), [[slug]] -> [slug](/slug)
  str = str.replace(/\[\[(?:([^|\]]+)\|)?([^\]]+)\]\]/g, (match, target, title) => {
    const slug = (target || title).toLowerCase().trim().replace(/\s+/g, "-");
    return `[${title || target}](/${slug})`;
  });

  return hypheMd.render(str);
}
