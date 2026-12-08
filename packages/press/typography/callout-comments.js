/**
 * Typography Plugin: Callout Comments
 *
 * Removes Obsidian-style `> [!comment]` and `> [!context]` callouts from markdown content.
 *
 * **Why this matters**: `[!comment]` holds personal editorial notes/TODOs and
 * `[!context]` holds private AI working context (git milestones, vault logs).
 * Neither should ever appear in published content. This plugin strips the entire
 * callout block cleanly before markdown parsing — just like `%%…%%` comments.
 *
 * A private callout starts with `> [!comment]` or `> [!context]` (case-insensitive,
 * with an optional fold `-`/`+` and title) and continues for every subsequent line
 * that is either a blockquote continuation (`> …`) or a blank line between quoted lines.
 *
 * **Example**:
 * Input:
 *   Some public text.
 *
 *   > [!comment] Mise au point
 *   > This is a private editorial note.
 *   > - [ ] Fix this later
 *
 *   More public text.
 *
 * Output:
 *   Some public text.
 *
 *   More public text.
 *
 * @plugin typography-callout-comments
 * @stage pre
 */

/**
 * Detector: Always run (comment callouts might exist anywhere)
 * @returns {boolean} - Always true
 */
export const detect = () => true;

/**
 * Transform: Strip `> [!comment]` callout blocks from content.
 *
 * Strategy: process line-by-line. When we encounter a line matching
 * `> [!comment]`, we enter "stripping" mode and consume every subsequent
 * blockquote continuation line (`> …` or `>`). We also consume blank
 * lines that sit between quoted lines (Obsidian allows blank lines
 * inside a callout as long as the next non-blank line is still quoted).
 * We stop when we hit a non-blank, non-blockquote line.
 *
 * @param {string} text - Raw markdown content
 * @returns {string} - Content with comment callouts removed
 */
export const transform = (text) => {
  const lines = text.split("\n");
  const result = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Detect the start of a [!comment], [!comments], or [!context] callout (case-insensitive)
    if (/^>\s*\[!(?:comments?|context)\b/.test(line.toLowerCase())) {
      // Skip the opening line
      i++;

      // Consume all continuation lines of this callout block
      while (i < lines.length) {
        const current = lines[i];

        // Blockquote continuation: `> …` or bare `>`
        if (/^>/.test(current)) {
          i++;
          continue;
        }

        // Blank line — could be inside the callout or the end of it.
        // Peek ahead: if the next non-blank line is still a `>` line,
        // this blank line is part of the callout.
        if (current.trim() === "") {
          let peek = i + 1;
          while (peek < lines.length && lines[peek].trim() === "") {
            peek++;
          }
          if (
            peek < lines.length &&
            /^>/.test(lines[peek]) &&
            !/^>\s*\[!/.test(lines[peek])
          ) {
            // Blank line(s) followed by more blockquote content (not a new
            // callout) — still inside the comment block
            i++;
            continue;
          }
        }

        // Not a continuation — stop consuming
        break;
      }

      continue;
    }

    result.push(line);
    i++;
  }

  return result.join("\n");
};

/**
 * Plugin metadata
 */
export const metadata = {
  name: "Callout Comments",
  id: "typography-callout-comments",
  description:
    "Removes Obsidian-style > [!comment] callout blocks from content before rendering",
  version: "1.0.0",
  stage: "pre",
  priority: 6, // Run right after obsidian-comments (priority 5)
  locale: "all",
};
