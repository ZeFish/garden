export function createExcerpt(content, options = {}) {
  if (!content) return "";

  const config = {
    length: 100,
    ellipsis: "...",
    ...options,
  };

  let text = String(content);
  text = text.replace(/^---[\s\S]*?---/, "");

  // 1. STRIP UNWANTED BLOCKS FIRST (Before finding first paragraph)
  // Obsidian comments
  text = text.replace(/%%[\s\S]*?%%/g, "");
  // Code blocks (greedy up to closing backticks)
  text = text.replace(/```[\s\S]*?```/g, "");
  text = text.replace(/~~~[\s\S]*?~~~/g, "");
  // Inline code
  text = text.replace(/`[^`]*`/g, "");
  // Obsidian callouts
  text = text.replace(/^[ \t]*>?[ \t]*\[!.*?\][\s\S]*?(?=\n\s*\n|$)/gm, "");
  // Images
  text = text.replace(/!\[\[.*?\]\]/g, "");
  text = text.replace(/!\[.*?\]\(.*?\)/g, "");
  // HTML tags (images, iframes, etc)
  text = text.replace(/<[^>]*>/g, "");
  // Headings & Horizontal rules
  text = text.replace(/^#+\s+/gm, "");
  text = text.replace(/^[-*_]{3,}\s*$/gm, "");
  // Directives
  text = text.replace(/^::[a-zA-Z][\w-]*[^\n]*\n[\s\S]*?^::end/gm, "");
  text = text.replace(/^::[a-zA-Z][\w-]*.*$/gm, "");

  let hasExplicitExcerpt = false;
  const excerptIndex = text.search(/^[ \t>]*::\s*excerpt\s*$/m);
  if (excerptIndex !== -1) {
    text = text.substring(0, excerptIndex).trim();
    hasExplicitExcerpt = true;
  } else {
    text = text.trimStart();
    const match = text.match(/\n\s*\n/);
    if (match) {
      text = text.substring(0, match.index);
    }
  }

  // Combined wikilinks
  text = text.replace(/\[\[([^\]|]*)(?:\|[^\]]*)?\]\]/g, "$1");

  text = text
    .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2");

  // Combined blockquotes and lists
  text = text.replace(/^>\s?|^[\*\-\+]\s|^\d+\.\s/gm, "");

  text = text.replace(/\s+/g, " ").trim();

  if (hasExplicitExcerpt) {
    // Preserve paragraph structure for explicit excerpts
    return text
      .split(/\n\s*\n/)
      .map(p => p.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .join("\n\n");
  }

  if (!text) return "";

  const words = text.split(" ");
  if (words.length <= config.length) return text;

  return words.slice(0, config.length).join(" ") + config.ellipsis;
}
