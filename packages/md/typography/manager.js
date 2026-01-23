/**
 * Typography Plugin Manager
 *
 * Manages typography transformation plugins that run before, during, or after
 * markdown-it processing to apply classical typographic rules.
 *
 * Unlike feature plugins (math, mermaid), typography plugins are text transformers
 * that work on strings, not components.
 *
 * @module typography-manager
 */

import Log from "@stnd/log";

const log = Log({ scope: "Typography" });

/**
 * @typedef {Object} TypographyPlugin
 * @property {Function} detect - Whether plugin should run
 * @property {Function} transform - Text transformation function
 * @property {Object} metadata - Plugin metadata
 */

/**
 * Registry of typography plugins by stage
 */
const TYPOGRAPHY_REGISTRY = {
  pre: [], // Run before markdown parsing
  markdown: [], // Markdown-it plugins (core.ruler, inline.ruler, etc.)
  post: [], // Run after HTML generation
};

/**
 * Register a typography plugin
 *
 * @param {string} id - Unique plugin ID
 * @param {TypographyPlugin} plugin - Plugin module
 * @returns {void}
 */
export function registerTypographyPlugin(id, plugin) {
  // Validate structure
  if (!plugin.metadata) {
    log.warn(`Typography plugin "${id}" missing metadata. Skipping.`);
    return;
  }

  const { stage = "post", priority = 50 } = plugin.metadata;

  // Validate stage
  if (!["pre", "markdown", "post"].includes(stage)) {
    log.error(
      `Invalid stage "${stage}" for plugin "${id}". Must be: pre, markdown, post`,
    );
    return;
  }

  // Add to appropriate registry
  const registry = TYPOGRAPHY_REGISTRY[stage];
  registry.push({ id, plugin });

  // Sort by priority (lower = first)
  registry.sort((a, b) => {
    const priorityA = a.plugin.metadata?.priority ?? 50;
    const priorityB = b.plugin.metadata?.priority ?? 50;
    return priorityA - priorityB;
  });

  log.debug(
    `Registered typography plugin: ${id} [${stage}] (priority: ${priority})`,
  );
}

/**
 * Run pre-processing plugins
 *
 * @param {string} content - Raw markdown content
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed content
 */
export function runPreProcessing(content, context = {}) {
  const { frontmatter = {} } = context;
  let result = content;

  for (const { id, plugin } of TYPOGRAPHY_REGISTRY.pre) {
    try {
      // Check if plugin should run
      if (!plugin.detect || !plugin.detect(frontmatter, result)) {
        continue;
      }

      // Skip if locale-specific and doesn't match
      if (
        plugin.metadata.locale &&
        plugin.metadata.locale !== "all" &&
        plugin.metadata.locale !== context.locale
      ) {
        continue;
      }

      result = plugin.transform(result, context);
      log.debug(`✓ Applied pre-processing: ${id}`);
    } catch (error) {
      log.error(`Error in pre-processing plugin "${id}":`, error);
      // Continue with other plugins
    }
  }

  return result;
}

/**
 * Get markdown-it plugins that need to be registered
 *
 * @param {Object} frontmatter - Note frontmatter
 * @param {string} content - Note content
 * @returns {Array} - Array of markdown-it plugin functions
 */
export function getMarkdownItPlugins(frontmatter = {}, content = "") {
  const plugins = [];

  for (const { id, plugin } of TYPOGRAPHY_REGISTRY.markdown) {
    try {
      // Check if plugin should run
      if (!plugin.detect || !plugin.detect(frontmatter, content)) {
        continue;
      }

      // Markdown-it plugins should export a 'markdownPlugin' function
      if (
        plugin.markdownPlugin &&
        typeof plugin.markdownPlugin === "function"
      ) {
        plugins.push({ id, fn: plugin.markdownPlugin });
        log.debug(`✓ Including markdown-it plugin: ${id}`);
      }
    } catch (error) {
      log.error(`Error loading markdown-it plugin "${id}":`, error);
    }
  }

  return plugins;
}

/**
 * Run post-processing plugins
 *
 * @param {string} html - Rendered HTML
 * @param {Object} context - Rendering context
 * @returns {string} - Transformed HTML
 */
export function runPostProcessing(html, context = {}) {
  const { frontmatter = {} } = context;
  let result = html;

  for (const { id, plugin } of TYPOGRAPHY_REGISTRY.post) {
    try {
      // Check if plugin should run
      if (!plugin.detect || !plugin.detect(frontmatter, result)) {
        continue;
      }

      // Skip if locale-specific and doesn't match
      if (
        plugin.metadata.locale &&
        plugin.metadata.locale !== "all" &&
        plugin.metadata.locale !== context.locale
      ) {
        continue;
      }

      result = plugin.transform(result, context);
      log.debug(`✓ Applied post-processing: ${id}`);
    } catch (error) {
      log.error(`Error in post-processing plugin "${id}":`, error);
      // Continue with other plugins
    }
  }

  return result;
}

/**
 * Get all registered typography plugins (debugging)
 *
 * @returns {Object} - Registry object with all plugins
 */
export function getAllTypographyPlugins() {
  return {
    pre: [...TYPOGRAPHY_REGISTRY.pre],
    markdown: [...TYPOGRAPHY_REGISTRY.markdown],
    post: [...TYPOGRAPHY_REGISTRY.post],
  };
}

/**
 * Clear all typography plugins (testing)
 *
 * @returns {void}
 */
export function clearTypographyPlugins() {
  TYPOGRAPHY_REGISTRY.pre.length = 0;
  TYPOGRAPHY_REGISTRY.markdown.length = 0;
  TYPOGRAPHY_REGISTRY.post.length = 0;
  log.debug("Cleared all typography plugins");
}

export default {
  registerTypographyPlugin,
  runPreProcessing,
  getMarkdownItPlugins,
  runPostProcessing,
  getAllTypographyPlugins,
  clearTypographyPlugins,
};
