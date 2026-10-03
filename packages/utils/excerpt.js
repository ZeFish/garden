import MarkdownIt from "markdown-it";

/**
 * @stnd/utils — Excerpt & Markdown extraction utilities
 *
 * Uses an AST (Abstract Syntax Tree) via markdown-it to precisely
 * extract text content, avoiding fragile regex replacements.
 */

const md = new MarkdownIt({ html: true });

export function createExcerpt(content, options = {}) {
  if (!content) return "";

  const config = {
    length: 100,
    ellipsis: "...",
    ...options,
  };

  let text = String(content);

  // 1. Remove Frontmatter
  text = text.replace(/^﻿?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/, "");

  // 2. Check for explicit ::excerpt marker — before the generic ::directive
  //    strip below, which would otherwise erase the line itself (`excerpt`
  //    has the exact same shape as `hero`, `feature`, etc.) and silently
  //    fall back to the first-paragraph heuristic.
  let isExplicit = false;
  const excerptMatch = text.match(/^[ \t>]*::\s*excerpt(?:[ \t]+.*)?$/im);

  if (excerptMatch && excerptMatch.index !== undefined) {
    text = text.slice(0, excerptMatch.index);
    isExplicit = true;
  }

  // 3. Pre-process Obsidian specifics
  text = text.replace(/%%[\s\S]*?%%/g, "");
  text = text.replace(/^::[a-zA-Z][\w-]*[^\n]*\n[\s\S]*?^::end/gm, "");
  text = text.replace(/^::[a-zA-Z][\w-]*.*$/gm, "");

  // 4. Parse into an Abstract Syntax Tree (AST)
  const tokens = md.parse(text, {});

  let extractedText = "";

  if (isExplicit) {
    const paragraphs = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "paragraph_open") {
        const pText = getParagraphText(tokens, i);
        if (pText) paragraphs.push(pText);
      }
    }
    extractedText = paragraphs.join("\n\n");
  } else {
    let insideBlockquote = false;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "blockquote_open") insideBlockquote = true;
      if (tokens[i].type === "blockquote_close") insideBlockquote = false;

      if (!insideBlockquote && tokens[i].type === "paragraph_open") {
        const pText = getParagraphText(tokens, i);
        if (pText && pText.length > 0) {
          extractedText = pText;
          break;
        }
      }
    }
  }

  if (!extractedText) return "";

  const collapsed = extractedText.replace(/\s+/g, " ");
  const words = collapsed.split(" ");

  if (words.length <= config.length) return collapsed;

  return words.slice(0, config.length).join(" ") + config.ellipsis;
}

function getParagraphText(tokens, index) {
  let text = "";
  const inline = tokens[index + 1];
  if (inline && inline.type === "inline" && inline.children) {
    inline.children.forEach((child) => {
      // Ignorer explicitement les images (type 'image') et les liens wikilink d'image
      if (child.type === "text") {
        let content = child.content.replace(/!\[\[.*?\]\]/g, ""); // Supprimer les images
        content = content.replace(/\[\[([^\]|]+\|)?([^\]]+)\]\]/g, "$2"); // Nettoyer wikilinks
        text += content;
      } else if (child.type === "code_inline") {
        text += child.content;
      }
    });
  }
  return text.trim();
}
