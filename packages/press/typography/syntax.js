/**
 * Syntax Pattern Processor
 *
 * Implements the ::syntax system for layout directives in markdown content.
 * Inspired by Obsidian's callout syntax and MDX component model.
 *
 * Supports three pattern types:
 * 1. Smart Paragraph - Single-line directive that affects next paragraph
 *    Example: ::hero (next paragraph becomes <p class="hero">)
 * 2. Inline - Single-line directive with content
 *    Example: ::note This is important
 * 3. Block - Multi-line container with ::end delimiter
 *    Example: ::callout title\ncontent\n::end
 *
 * @module typography/syntax
 * @stage pre (runs before markdown parsing)
 * @priority 10 (runs early to allow markdown within patterns)
 */

import Log from "@stnd/log";
import { BUILTIN_PATTERNS } from "./patterns/index.js";
import { splitContent } from "./patterns/shared.js";

const log = Log({ scope: "Syntax" });

/**
 * Plugin Metadata
 */
export const metadata = {
  id: "syntax-processor",
  name: "Syntax Pattern Processor",
  description: "Processes ::syntax layout directives",
  stage: "pre", // Run before markdown parsing
  priority: 10, // Run early
  locale: "all",
};

/**
 * Detect if content contains ::syntax patterns
 */
export function detect(frontmatter, content) {
  if (!content || typeof content !== "string") return false;

  // Check for any ::pattern at line start (allowing optional indent or blockquote markers)
  if (/^[ \t>]*::[a-zA-Z]/m.test(content)) return true;

  // A page may use ```example fences without a single ::pattern of its own
  // (plain markdown shown live) — it still needs this pass to expand them.
  return /^[ \t]*(`{3,}|~{3,})example\b/m.test(content);
}

/**
 * Pattern Handler Registry
 * Stores all registered pattern handlers
 */
const PATTERN_HANDLERS = new Map();

/**
 * Register a pattern handler
 *
 * @param {string} name - Pattern name (used as ::name)
 * @param {Object} options - Handler options
 * @param {string} options.type - 'smart' | 'inline' | 'block'
 * @param {number} options.priority - Execution order (lower first)
 * @param {Function} handler - Handler function
 */
function registerPattern(name, options, handler) {
  if (typeof options === "function") {
    handler = options;
    options = {};
  }

  const config = {
    type: "block", // Default to block
    priority: 100,
    ...options,
    handler,
  };

  PATTERN_HANDLERS.set(name, config);
  log.debug(`::${name} [${config.type}]`);
}

/**
 * Process Smart Paragraph Patterns
 * Example: ::hero (next paragraph gets class="hero")
 *
 * @param {string} content - Content to process
 * @param {string} name - Pattern name
 * @param {Function} handler - Handler function
 * @returns {string} - Processed content
 */
function processSmartParagraph(content, name, handler, context) {
  // Match ::name at line start, followed by newlines and paragraph content
  // The paragraph continues until a blank line (two newlines in a row)
  // Regex explains:
  // 1. ^[ \t>]* -> Start of line, optional spaces or blockquote markers
  // 2. ::${name} -> The pattern name
  // 3. [ \t]*\r?\n+ -> Optional spaces, then one or more newlines (handling \r)
  // 4. ([^\n]+(?:\r?\n(?!\r?\n)[^\n]+)*) -> The paragraph: anything until a double newline
  const regex = new RegExp(
    `^[ \t>]*::${name}[ \t]*\\r?\\n+([^\\n]+(?:\\r?\\n(?!\\r?\\n)[^\\n]+)*)`,
    "gm",
  );

  return content.replace(regex, (fullMatch, paragraph) => {
    try {
      return handler({
        type: "smart",
        name,
        content: paragraph.trim(),
        raw: fullMatch,
        context,
      });
    } catch (error) {
      log.error(`Error in smart pattern ::${name}:`, error);
      return fullMatch;
    }
  });
}

/**
 * Process Inline Patterns
 * Example: ::note This is important text
 *
 * @param {string} content - Content to process
 * @param {string} name - Pattern name
 * @param {Function} handler - Handler function
 * @returns {string} - Processed content
 */
function processInline(content, name, handler, context) {
  const regex = new RegExp(`^[ \t>]*::${name}\\s+([^\\n]+)`, "gm");

  return content.replace(regex, (fullMatch, value) => {
    try {
      return handler({
        type: "inline",
        name,
        value: String(value).trim(),
        args: String(value).trim(),
        raw: fullMatch,
        context,
      });
    } catch (error) {
      log.error(`Error in inline pattern ::${name}:`, error);
      return fullMatch;
    }
  });
}

/**
 * Process Standalone Patterns
 * A directive that stands on its own line with NO required content — only an
 * optional label/args on the same line. Where `::note` needs text after it, a
 * standalone like `::download` is meaningful by itself (and `::download My label`
 * just customises it).
 * Example: ::download  |  ::download Toutes les photos
 *
 * @param {string} content - Content to process
 * @param {string} name - Pattern name
 * @param {Function} handler - Handler function
 * @returns {string} - Processed content
 */
function processStandalone(content, name, handler, context) {
  const regex = new RegExp(`^[ \t>]*::${name}(?:[ \t]+([^\\n]*))?$`, "gm");

  return content.replace(regex, (fullMatch, value) => {
    try {
      return handler({
        type: "standalone",
        name,
        value: String(value || "").trim(),
        args: String(value || "").trim(),
        raw: fullMatch,
        context,
      });
    } catch (error) {
      log.error(`Error in standalone pattern ::${name}:`, error);
      return fullMatch;
    }
  });
}

/**
 * Process Block Patterns
 * Example: ::callout title\ncontent\n::end
 *
 * @param {string} content - Content to process
 * @param {string} name - Pattern name
 * @param {Function} handler - Handler function
 * @returns {string} - Processed content
 */
function processBlock(content, name, handler, context) {
  // Regex explains:
  // 1. ^[ \t>]* -> Start of line, optional spaces/quotes
  // 2. ::${name} -> Pattern start
  // 3. (?:[ \t]+([^\n]*))? -> Optional args on the same line preceded by spaces
  // 4. \r?\n -> Newline after header
  // 5. ([\s\S]*?) -> Content (non-greedy)
  // 6. ^[ \t>]*::end -> End marker at start of line
  const regex = new RegExp(`^[ \t>]*::${name}(?:[ \t]+([^\\n]*))?\\r?\\n([\\s\\S]*?)^[ \t>]*::end[ \t>]*$`, "gm");

  return content.replace(regex, (fullMatch, args, innerContent) => {
    try {
      return handler({
        type: "block",
        name,
        args: String(args || "").trim(),
        content: String(innerContent || "").trim(),
        raw: fullMatch,
        context,
      });
    } catch (error) {
      log.error(`Error in block pattern ::${name}:`, error);
      return fullMatch;
    }
  });
}

/**
 * Fenced code blocks (``` or ~~~) are *text about* the syntax, not syntax: a
 * guide has to be able to show `::callout … ::end` without it turning into a
 * callout. They are swapped for placeholders for the duration of the pass and
 * put back verbatim afterwards. (Nothing here ever matched fences before, so
 * the source of a ::block could not be displayed — only its rendered HTML.)
 */
const FENCE_RE = /^([ \t]*)(`{3,}|~{3,})([^\n]*)\n([\s\S]*?)^\1\2[ \t]*$/gm;

function maskFences(content, store) {
  return content.replace(FENCE_RE, (fence) => {
    store.push(fence);
    return `\u0000FENCE${store.length - 1}\u0000`;
  });
}

function unmaskFences(content, store) {
  // Restore repeatedly: an example's source fence is itself inside nothing, but
  // be safe against a placeholder being introduced by an earlier restore.
  let out = content;
  for (let i = 0; i < 3 && out.includes("\u0000FENCE"); i++) {
    out = out.replace(/\u0000FENCE(\d+)\u0000/g, (_, n) => store[Number(n)]);
  }
  return out;
}

/**
 * ```example fences: show the source AND the live result.
 *
 * Written as a fence on purpose — its body is opaque to the syntax pass, so an
 * example can contain ::callout … ::end (or any other block) without the first
 * ::end closing the wrong thing, and the file still reads naturally in any
 * markdown editor. The body appears twice: verbatim in a ```markdown fence
 * (masked, so shown as written) and as live markdown (processed like the rest
 * of the page), under the same "**Live**" label and `.stnd-doc-live` stage the
 * manual already uses for its CSS `@example`s (see stnd.build's doc-comments).
 */
const EXAMPLE_RE = /^([ \t]*)(`{3,}|~{3,})example[ \t]*[^\n]*\n([\s\S]*?)^\1\2[ \t]*$/gm;

function expandExamples(content) {
  return content.replace(EXAMPLE_RE, (_, indent, fence, body) => {
    const source = body.replace(/\s+$/, "");
    return (
      `${fence}markdown\n${source}\n${fence}\n\n` +
      `**Live**\n\n` +
      `<div class="stnd-doc-live">\n\n${source}\n\n</div>`
    );
  });
}

/**
 * Main Transform Function
 *
 * @param {string} content - Raw markdown content
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed content
 */
export function transform(content, context = {}) {
  // Examples first (so their live copy is processed), then hide every fence.
  const fences = [];
  let result = maskFences(expandExamples(content), fences);

  // Built-ins first, then patterns the app declared (same name = app wins)
  const handlers = new Map(PATTERN_HANDLERS);
  for (const [name, def] of Object.entries(context.patterns ?? {})) {
    if (typeof def?.handler !== "function") {
      log.warn(`Pattern ::${name} has no handler — ignored`);
      continue;
    }
    handlers.set(name, { type: "block", priority: 100, ...def });
  }

  // Sort handlers by priority
  const sorted = Array.from(handlers.entries()).sort(
    (a, b) => a[1].priority - b[1].priority,
  );

  // Process each pattern type in order
  for (const [name, config] of sorted) {
    const { type, handler } = config;

    // Process smart paragraph patterns
    if (type === "smart") {
      result = processSmartParagraph(result, name, handler, context);
    }

    // Process inline patterns
    if (type === "inline") {
      result = processInline(result, name, handler, context);
    }

    // Process standalone patterns (bare directive, optional label)
    if (type === "standalone") {
      result = processStandalone(result, name, handler, context);
    }

    // Process block patterns
    if (type === "block") {
      result = processBlock(result, name, handler, context);
    }

    // Process dual patterns (both block and standalone)
    if (type === "dual") {
      result = processBlock(result, name, handler, context);
      result = processStandalone(result, name, handler, context);
    }
  }

  // Warn about unprocessed patterns (for debugging)
  // Only if checkSyntax is explicitly true (default)
  if (context.checkSyntax !== false) {
    const unprocessed = findUnprocessedPatterns(result);
    unprocessed.forEach((pattern) => {
      log.warn(`Unprocessed pattern: ::${pattern}`);
    });
  }

  return unmaskFences(result, fences);
}

/**
 * Find unprocessed ::patterns (for debugging)
 */
export function findUnprocessedPatterns(content) {
  const patterns = [];
  const regex = /^[ \t>]*::([\w-]+)/gm;
  let match;

  // Fenced code is documentation of the syntax, not unprocessed syntax.
  content = content.replace(FENCE_RE, "");

  while ((match = regex.exec(content)) !== null) {
    patterns.push(match[1]);
  }

  return [...new Set(patterns)];
}

// ============================================================================
// BUILT-IN PATTERNS
// ============================================================================
// The patterns themselves live in ./patterns/ in the same shape an app uses
// for `press.patterns` (see SYNTAX_GUIDE.md); this file is only the engine.

for (const [name, definition] of Object.entries(BUILTIN_PATTERNS)) {
  registerPattern(name, definition, definition.handler);
}

// Export for testing/debugging
export { PATTERN_HANDLERS, registerPattern, splitContent };
