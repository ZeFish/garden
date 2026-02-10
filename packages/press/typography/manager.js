/**
 * Typography Folio Manager
 *
 * Manages typography transformation folios that run before, during, or after
 * markdown-it processing to apply classical typographic rules.
 *
 * Unlike feature folios (math, mermaid), typography folios are text transformers
 * that work on strings, not components.
 *
 * @module typography-manager
 */

import Log from "@stnd/log";

const log = Log({ scope: "Typography" });

/**
 * @typedef {Object} TypographyFolio
 * @property {Function} detect - Whether folio should run
 * @property {Function} transform - Text transformation function
 * @property {Object} metadata - Folio metadata
 */

/**
 * Registry of typography folios by stage
 */
const TYPOGRAPHY_REGISTRY = {
  pre: [], // Run before markdown parsing
  markdown: [], // Markdown-it folios (core.ruler, inline.ruler, etc.)
  post: [], // Run after HTML generation
};

/**
 * Register a typography folio
 *
 * @param {string} id - Unique folio ID
 * @param {TypographyFolio} folio - Folio module
 * @returns {void}
 */
export function registerTypographyFolio(id, folio) {
  // Validate structure
  if (!folio.metadata) {
    log.warn(`Typography folio "${id}" missing metadata. Skipping.`);
    return;
  }

  const { stage = "post", priority = 50 } = folio.metadata;

  // Validate stage
  if (!["pre", "markdown", "post"].includes(stage)) {
    log.error(
      `Invalid stage "${stage}" for folio "${id}". Must be: pre, markdown, post`,
    );
    return;
  }

  // Add to appropriate registry
  const registry = TYPOGRAPHY_REGISTRY[stage];
  registry.push({ id, folio });

  // Sort by priority (lower = first)
  registry.sort((a, b) => {
    const priorityA = a.folio.metadata?.priority ?? 50;
    const priorityB = b.folio.metadata?.priority ?? 50;
    return priorityA - priorityB;
  });

  log.debug(`${id} [${stage}] (priority: ${priority})`);
}

/**
 * Run pre-processing folios
 *
 * @param {string} content - Raw markdown content
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed content
 */
export function runPreProcessing(content, context = {}) {
  const { frontmatter = {} } = context;
  let result = content;

  for (const { id, folio } of TYPOGRAPHY_REGISTRY.pre) {
    try {
      // Check if folio should run
      if (!folio.detect || !folio.detect(frontmatter, result)) {
        continue;
      }

      // Skip if locale-specific and doesn't match
      if (
        folio.metadata.locale &&
        folio.metadata.locale !== "all" &&
        folio.metadata.locale !== context.locale
      ) {
        continue;
      }

      result = folio.transform(result, context);
      log.debug(`✓ Applied pre-processing: ${id}`);
    } catch (error) {
      log.error(`Error in pre-processing folio "${id}":`, error);
      // Continue with other folios
    }
  }

  return result;
}

/**
 * Get markdown-it folios that need to be registered
 *
 * @param {Object} frontmatter - Note frontmatter
 * @param {string} content - Note content
 * @returns {Array} - Array of markdown-it folio functions
 */
export function getMarkdownItFolios(frontmatter = {}, content = "") {
  const folios = [];

  for (const { id, folio } of TYPOGRAPHY_REGISTRY.markdown) {
    try {
      // Check if folio should run
      if (!folio.detect || !folio.detect(frontmatter, content)) {
        continue;
      }

      // Markdown-it folios should export a 'markdownFolio' function
      if (
        folio.markdownFolio &&
        typeof folio.markdownFolio === "function"
      ) {
        folios.push({ id, fn: folio.markdownFolio });
        log.debug(`✓ Including markdown-it folio: ${id}`);
      }
    } catch (error) {
      log.error(`Error loading markdown-it folio "${id}":`, error);
    }
  }

  return folios;
}

/**
 * Run post-processing folios
 *
 * @param {string} html - Rendered HTML
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed HTML
 */
export function runPostProcessing(html, context = {}) {
  const { frontmatter = {} } = context;
  let result = html;

  for (const { id, folio } of TYPOGRAPHY_REGISTRY.post) {
    try {
      // Check if folio should run
      if (!folio.detect || !folio.detect(frontmatter, result)) {
        continue;
      }

      // Skip if locale-specific and doesn't match
      if (
        folio.metadata.locale &&
        folio.metadata.locale !== "all" &&
        folio.metadata.locale !== context.locale
      ) {
        continue;
      }

      result = folio.transform(result, context);
      log.debug(`✓ Applied post-processing: ${id}`);
    } catch (error) {
      log.error(`Error in post-processing folio "${id}":`, error);
      // Continue with other folios
    }
  }

  return result;
}

/**
 * Get all registered typography folios (debugging)
 *
 * @returns {Object} - Registry object with all folios
 */
export function getAllTypographyFolios() {
  return {
    pre: [...TYPOGRAPHY_REGISTRY.pre],
    markdown: [...TYPOGRAPHY_REGISTRY.markdown],
    post: [...TYPOGRAPHY_REGISTRY.post],
  };
}

/**
 * Clear all typography folios (testing)
 *
 * @returns {void}
 */
export function clearTypographyFolios() {
  TYPOGRAPHY_REGISTRY.pre.length = 0;
  TYPOGRAPHY_REGISTRY.markdown.length = 0;
  TYPOGRAPHY_REGISTRY.post.length = 0;
  log.debug("Cleared all typography folios");
}

export default {
  registerTypographyFolio,
  runPreProcessing,
  getMarkdownItFolios,
  runPostProcessing,
  getAllTypographyFolios,
  clearTypographyFolios,
};
