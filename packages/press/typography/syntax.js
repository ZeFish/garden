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
import { extractYouTubeId, extractVimeoId } from "../helpers.js";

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
 * Split content on delimiter (for columns/cards)
 *
 * @param {string} content - Content to split
 * @param {string} delimiter - Split delimiter
 * @returns {string[]} - Array of content chunks
 */
function splitContent(content, delimiter = "---") {
  return String(content || "")
    .split(new RegExp(`\\n${delimiter}\\n`))
    .map((s) => s.trim())
    .filter(Boolean);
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

  // Sort handlers by priority
  const sorted = Array.from(PATTERN_HANDLERS.entries()).sort(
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
// BUILT-IN PATTERN REGISTRATION
// ============================================================================

/**
 * Register Smart Paragraph Patterns
 * These affect the next paragraph without needing ::end
 */

// Hero sizing - wraps in div to allow markdown processing
registerPattern("hero", { type: "smart", priority: 50 }, (match) => {
  return `<div class="hero">

${match.content}

</div>`;
});

registerPattern("full", { type: "smart", priority: 50 }, (match) => {
  return `<div class="full">

${match.content}

</div>`;
});

// Feature sizing - wraps in div to allow markdown processing
registerPattern("feature", { type: "smart", priority: 50 }, (match) => {
  return `<div class="feature">

${match.content}

</div>`;
});

// Feature sizing - wraps in div to allow markdown processing
registerPattern("editorial", { type: "smart", priority: 50 }, (match) => {
  return `<div class="editorial">

${match.content}

</div>`;
});

// Excerpt block - wraps in div to allow markdown processing
registerPattern("excerpt", { type: "smart", priority: 50 }, (match) => {
  return `<div class="excerpt">

${match.content}

</div>`;
});

/**
 * Register Inline Patterns
 * Single-line directives with immediate content
 */

// Spacing utilities
registerPattern("space", { type: "inline", priority: 60 }, (match) => {
  const sizeMap = { small: "2", medium: "4", large: "6", xlarge: "8" };
  const size = (match.value || "").trim();
  return `<div class="space-${sizeMap[size] || "4"}"></div>\n`;
});

// Legacy inline alerts
registerPattern("note", { type: "inline", priority: 60 }, (match) => {
  return `<aside class="note">${match.value}</aside>`;
});

registerPattern("alert", { type: "inline", priority: 60 }, (match) => {
  return `<div class="alert">${match.value}</div>`;
});

registerPattern("warning", { type: "inline", priority: 60 }, (match) => {
  return `<div class="alert warning">${match.value}</div>`;
});

registerPattern("error", { type: "inline", priority: 60 }, (match) => {
  return `<div class="alert error">${match.value}</div>`;
});

registerPattern("success", { type: "inline", priority: 60 }, (match) => {
  return `<div class="alert success">${match.value}</div>`;
});

registerPattern("muted", { type: "inline", priority: 60 }, (match) => {
  return `<p class="muted">${match.value}</p>`;
});

registerPattern("subtle", { type: "inline", priority: 60 }, (match) => {
  return `<p class="subtle">${match.value}</p>`;
});

// Download button — a neutral primitive. Press only emits the markup + the
// `data-note-download` behaviour hook; the actual download (what it gathers, how
// it zips) and the default label live in the consuming app, so this stays
// framework-level and locale-agnostic. The author may bake a label:
//   ::download                 → app fills the default label
//   ::download Toutes les photos → uses the given label
registerPattern("download", { type: "standalone", priority: 60 }, (match) => {
  const label = (match.value || "").trim();
  const html = `<button type="button" class="btn note-download" data-note-download>${label}</button>\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html);
  }
  return html;
});

/**
 * Register Block Patterns
 * Multi-line containers with ::end delimiter
 */

// Callout system (Obsidian-style)
registerPattern("callout", { type: "block", priority: 40 }, (match) => {
  const args = String(match.args || "").trim();
  const content = String(match.content || "");

  // Parse args: [+-]? type
  const argsMatch = args.match(/^([+-])?\s*(.+)$/);
  if (!argsMatch) {
    return match.raw;
  }

  const [, fold, header] = argsMatch;
  const type = header.toLowerCase();
  const title = header.charAt(0).toUpperCase() + header.slice(1);
  const isCollapsible = fold === "+" || fold === "-";
  const isOpen = fold === "+";

  // Obsidian callout icons
  const icons = {
    note: "📝",
    tip: "💡",
    info: "ℹ️",
    warning: "⚠️",
    danger: "⚡",
    success: "✅",
    question: "❓",
    quote: "💬",
    abstract: "📋",
    bug: "🐛",
    example: "📄",
    failure: "❌",
    todo: "☑️",
  };

  const icon = icons[type] || icons.note;

  if (isCollapsible) {
    return `<details class="callout" data-callout="${type}"${isOpen ? " open" : ""}>
<summary class="callout-title">
<span class="callout-icon">${icon}</span>
<span class="callout-title-inner">${title}</span>
</summary>
<div class="callout-content">

${content}

</div>
</details>\n`;
  } else {
    return `<div class="callout" data-callout="${type}">
<div class="callout-title">
<span class="callout-icon">${icon}</span>
<span class="callout-title-inner">${title}</span>
</div>
<div class="callout-content">

${content}

</div>
</div>\n`;
  }
});

// Columns layout (doesn't split, just wraps - use ::split for multi-column)
registerPattern("columns", { type: "block", priority: 40 }, (match) => {
  const cols = match.args || "2";
  const items = splitContent(match.content);

  // If content has --- separators, create proper columns
  if (items.length > 1) {
    let html = `<div class="columns-${cols}">\n`;
    items.forEach((item) => {
      html += `<div class="column">

${item}

</div>\n`;
    });
    html += `</div>\n`;
    return html;
  }

  // Otherwise just wrap the content
  return `<div class="columns-${cols}">

${match.content}

</div>\n`;
});

// Card container
registerPattern("card", { type: "smart", priority: 40 }, (match) => {
  return `<div class="card">

${match.content}

</div>\n`;
});

// Toggle / Collapsible block
registerPattern("toggle", { type: "block", priority: 40 }, (match) => {
  const title = String(match.args || "Détails").trim();
  return `<details class="toggle-block">
<summary>${title}</summary>
<div class="toggle-content">

${match.content}

</div>
</details>\n`;
});

// Cards grid (auto-detect count from --- separators)
registerPattern("cards", { type: "block", priority: 40 }, (match) => {
  const cards = splitContent(match.content);
  const count = cards.length;

  let html = `<div class="grid-${count}">\n`;
  cards.forEach((card) => {
    html += `<div class="sm:row card">

${card}

</div>\n`;
  });
  html += `</div>\n`;
  return html;
});

// Container variants - full block (with ::end for multi-paragraph content)
registerPattern("full-block", { type: "block", priority: 40 }, (match) => {
  const align = (match.args || "").trim();
  const alignClass = align ? `text-${align}` : "";
  return `<div class="full ${alignClass}">

${match.content}

</div>\n`;
});

registerPattern("hero-block", { type: "block", priority: 40 }, (match) => {
  const align = (match.args || "").trim();
  const alignClass = align ? `text-${align}` : "";
  return `<div class="full ${alignClass}">

${match.content}

</div>\n`;
});

// Container variants - narrow
registerPattern("narrow", { type: "block", priority: 40 }, (match) => {
  return `<div class="narrow">

${match.content}

</div>\n`;
});

registerPattern("small", { type: "block", priority: 40 }, (match) => {
  return `<div class="narrow">

${match.content}

</div>\n`;
});

// Wide block (with ::end for multi-paragraph content)
registerPattern("wide-block", { type: "block", priority: 40 }, (match) => {
  return `<div class="wide">

${match.content}

</div>\n`;
});

registerPattern("wide", { type: "block", priority: 40 }, (match) => {
  return `<div class="wide">

${match.content}

</div>\n`;
});

registerPattern("feature-block", { type: "block", priority: 40 }, (match) => {
  return `<div class="wide">

${match.content}

</div>\n`;
});

// Grid layout
registerPattern("grid", { type: "block", priority: 40 }, (match) => {
  const items = splitContent(match.content);
  const count = items.length;

  let html = `<div class="grid-${count}">\n`;
  items.forEach((item) => {
    // Strip empty div tags that may result from removed HTML code blocks
    const cleanedItem = item.replace(/<div>\s*<\/div>/g, "").trim();
    html += `<div class="sm:row">

${cleanedItem}

</div>\n`;
  });
  html += `</div>\n`;
  return html;
});

// Split layout (e.g., ::split 8/4)
registerPattern("split", { type: "block", priority: 40 }, (match) => {
  const sizes = (match.args || "")
    .split("/")
    .map((n) => parseInt(n, 10))
    .filter((n) => !isNaN(n) && n > 0);
  const cols = splitContent(match.content);

  let html = '<div class="grid">\n';
  cols.forEach((col, i) => {
    const span = sizes[i] || Math.max(1, Math.floor(12 / cols.length));
    html += `<div class="sm:row col-${span}">

${col}

</div>\n`;
  });
  html += "</div>\n";
  return html;
});

// Image with caption
registerPattern("image", { type: "block", priority: 40 }, (match) => {
  const variant = (match.args || "").trim();
  const lines = String(match.content || "").split("\n");
  const url = (lines[0] || "").trim();
  const caption = lines.slice(1).join("\n").trim();

  let html = `<figure class="image-${variant}">\n`;
  html += `  <img src="${url}" alt="${caption || ""}">\n`;
  if (caption) html += `  <figcaption>${caption}</figcaption>\n`;
  html += `</figure>\n`;
  return html;
});

// Gallery
registerPattern("gallery", { type: "block", priority: 40 }, (match) => {
  const images = splitContent(match.content);
  const count = images.length;
  const colSpan = Math.max(1, Math.floor(12 / count));

  let html = '<div class="gallery grid gap-4">\n';
  images.forEach((img) => {
    const url = String(img || "").trim();
    html += `  <div class="col-12 md:col-${colSpan}">\n`;
    html += `    <img src="${url}" alt="">\n`;
    html += `  </div>\n`;
  });
  html += "</div>\n";
  return html;
});

// Button
registerPattern("button", { type: "block", priority: 40 }, (match) => {
  const variant = (match.args || "").trim();
  const linkMatch = String(match.content || "").match(
    /\[([^\]]+)\]\(([^)]+)\)/,
  );

  if (linkMatch) {
    const [, text, url] = linkMatch;
    const classes = variant ? `button button-${variant}` : "button";
    return `<a href="${url}" class="${classes}">${text}</a>\n`;
  }

  return match.raw;
});

// Video embed
registerPattern("video", { type: "inline", priority: 40 }, (match) => {
  const url = String(match.value || "").trim();
  if (!url) return "";

  let html = "";
  const ytId = extractYouTubeId(url);
  if (ytId) {
    html = `<div class="video-container">
  <iframe src="https://www.youtube-nocookie.com/embed/${ytId}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>\n`;
  } else {
    const vimeoId = extractVimeoId(url);
    if (vimeoId) {
      html = `<div class="video-container">
  <iframe src="https://player.vimeo.com/video/${vimeoId}" frameborder="0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>
</div>\n`;
    } else {
      // Fallback to native video tag
      html = `<div class="video-container">
  <video src="${url}" controls preload="metadata"></video>
</div>\n`;
    }
  }

  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Form
registerPattern("form", { type: "block", priority: 40 }, (match) => {
  const formType = (match.args || "").trim() || "contact";
  const fields = String(match.content || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);

  let html = `<form class="form form-${formType}" method="POST" action="/api/${formType}">\n`;

  fields.forEach((field) => {
    const fieldName = field.toLowerCase();
    const fieldType =
      fieldName === "email"
        ? "email"
        : fieldName === "message"
          ? "textarea"
          : "text";

    html += `  <div class="form-field">\n`;
    html += `    <label for="${fieldName}">${field}</label>\n`;

    if (fieldType === "textarea") {
      html += `    <textarea id="${fieldName}" name="${fieldName}" required></textarea>\n`;
    } else {
      html += `    <input type="${fieldType}" id="${fieldName}" name="${fieldName}" required>\n`;
    }

    html += `  </div>\n`;
  });

  html += `  <button type="submit" class="button button-primary">Send</button>\n`;
  html += `</form>\n`;

  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Dynamic Feed & List Directives
registerPattern("feed", { type: "inline", priority: 40 }, (match) => {
  const query = String(match.value || "").trim();
  const html = `<div class="dynamic-feed-placeholder" data-feed-type="feed" data-feed-query="${query}"></div>\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

registerPattern("list", { type: "inline", priority: 40 }, (match) => {
  const query = String(match.value || "").trim();
  const html = `<div class="dynamic-feed-placeholder" data-feed-type="list" data-feed-query="${query}"></div>\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Embed a named interactive component. Press only ever emits a placeholder —
// it has no Astro compiler and can't render a component itself. Same
// deferred-resolution shape as ::feed/::list: the consuming app scans the
// rendered HTML for this placeholder and swaps in real markup (here, via
// Astro's Container API instead of a DB query). Degrades to plain
// `::widget Name` text in any renderer that doesn't know this pattern —
// same as every other directive in this file.
registerPattern("widget", { type: "inline", priority: 40 }, (match) => {
  const name = String(match.value || "").trim();
  if (!name) return "";
  const html = `<div class="stnd-widget-embed" data-widget="${name}"></div>\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Screen separation & paginated sections
// Standalone: ::screen or ::screen full
// Block: ::screen ... ::end or ::screen full ... ::end
registerPattern("screen", { type: "dual", priority: 50 }, (match) => {
  const variant = (match.args || match.value || "").trim();
  const variantClass = variant ? ` screen-${variant}` : "";

  if (match.type === "block") {
    return `<section class="stnd-screen-section${variantClass}" data-screen-section data-media-stop>\n\n${match.content}\n\n</section>\n`;
  }

  const html = `<hr class="stnd-screen-break${variantClass}" data-screen-break data-media-stop />\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Alias: ::screen-break (standalone)
registerPattern("screen-break", { type: "standalone", priority: 50 }, (match) => {
  const variant = (match.value || "").trim();
  const variantClass = variant ? ` screen-${variant}` : "";
  const html = `<hr class="stnd-screen-break${variantClass}" data-screen-break data-media-stop />\n`;
  if (match.context && typeof match.context.preserve === "function") {
    return match.context.preserve(html, true);
  }
  return html;
});

// Export for testing/debugging
export { PATTERN_HANDLERS, registerPattern, splitContent };
