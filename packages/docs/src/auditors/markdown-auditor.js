import fs from "node:fs";

/**
 * Standard Framework - Markdown Auditor
 * Enforces convention: "Never hard-wrap lines in any .md file."
 * In Obsidian, hard line breaks inside paragraphs render as <br> and break the Swiss layout.
 */

export function lintMarkdown(content, filename = "inline.md") {
  const issues = [];
  const lines = content.split("\n");

  let inCodeBlock = false;
  let inFrontmatter = false;
  let inTable = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const line = lines[i];
    const trimmed = line.trim();

    // Frontmatter toggle
    if (i === 0 && trimmed === "---") {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (trimmed === "---") {
        inFrontmatter = false;
      }
      continue;
    }

    // Code block toggle
    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (inCodeBlock) continue;

    // Table row
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      inTable = true;
      continue;
    } else {
      inTable = false;
    }

    // Empty lines, headers, lists, blockquotes, horizontal rules
    if (
      trimmed === "" ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("- ") ||
      trimmed.startsWith("* ") ||
      trimmed.startsWith("+ ") ||
      /^\d+\.\s/.test(trimmed) ||
      trimmed.startsWith(">") ||
      trimmed.startsWith("<") ||
      trimmed === "---" ||
      trimmed === "***"
    ) {
      continue;
    }

    // Check if the next line exists and is a continued prose paragraph (not empty, not heading/list/table/code)
    if (i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      const nextTrimmed = nextLine.trim();

      const isNextProseContinuation =
        nextTrimmed !== "" &&
        !nextTrimmed.startsWith("#") &&
        !nextTrimmed.startsWith("- ") &&
        !nextTrimmed.startsWith("* ") &&
        !nextTrimmed.startsWith("+ ") &&
        !/^\d+\.\s/.test(nextTrimmed) &&
        !nextTrimmed.startsWith(">") &&
        !nextTrimmed.startsWith("<") &&
        !nextTrimmed.startsWith("|") &&
        !nextTrimmed.startsWith("```") &&
        !nextTrimmed.startsWith("~~~") &&
        nextTrimmed !== "---";

      // If current line ends with a word or comma or colon (not ending with a bullet or special marker)
      // and next line continues, this indicates a hard line-break in a paragraph.
      if (isNextProseContinuation && line.length < 120 && !trimmed.endsWith("  ")) {
        // Warning: hard-wrapped paragraph line
        issues.push({
          file: filename,
          line: lineNum,
          rule: "no_hard_wrapped_markdown",
          severity: "warning",
          message: `Paragraph line appears hard-wrapped (length ${line.length}). Standard Convention: "Never hard-wrap lines in any .md file" for Obsidian compatibility.`
        });
      }
    }
  }

  return issues;
}
