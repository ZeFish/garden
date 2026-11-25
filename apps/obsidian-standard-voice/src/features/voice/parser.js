"use strict";

const { splitFrontmatter } = require("../clean/cleaner.js");

/**
 * Convert Obsidian/Standard Markdown into clean spoken paragraphs.
 * @param {string} markdown
 * @returns {string[]}
 */
function markdownToSpeechParagraphs(markdown) {
  if (!markdown || !markdown.trim()) return [];

  const { body } = splitFrontmatter(markdown);

  let text = body
    .replace(/\r\n/g, "\n")
    // Remove Obsidian comments, HTML comments, fenced code blocks, and embeds
    .replace(/%%[\s\S]*?%%/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "\n")
    .replace(/```[\s\S]*?```/g, "\n")
    .replace(/!\[\[[^\]]+\]\]/g, "\n")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "\n");

  // Normalize wikilinks and markdown links
  text = text
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "");

  // Clean callout headers and blockquote prefixes
  text = text
    .replace(/^>\s*\[![^\]]+\][+-]?\s*(.*)$/gm, (_, title) =>
      title && title.trim() ? `${title.trim()}.` : "",
    )
    .replace(/^>\s?/gm, "");

  // Strip headings, list markers, task checkboxes, horizontal rules, inline marks
  text = text
    .replace(/^[ \t]*(?:---+|___+|\*\*\*+)[ \t]*$/gm, "")
    .replace(/^#{1,6}[ \t]+(.+)$/gm, "$1.")
    .replace(/^[ \t]*[-*+][ \t]+\[[ xX]\][ \t]+/gm, "")
    .replace(/^[ \t]*[-*+][ \t]+/gm, "")
    .replace(/^[ \t]*\d+[.)][ \t]+/gm, "")
    .replace(/==([^=]+)==/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/_([^_]+)_/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\|/g, ", ");

  return text
    .split(/\n{2,}/)
    .map((block) => block.replace(/\s*\n\s*/g, " ").replace(/\s{2,}/g, " ").trim())
    .filter((block) => /[a-zA-ZÀ-ÿ0-9]/.test(block));
}

module.exports = {
  markdownToSpeechParagraphs,
};
