/**
 * @stnd/astro Markdown Plugins
 *
 * Unified export for all remark and rehype plugins used by the Standard Framework.
 * These plugins enhance markdown processing with typography, backlinks, and formatting.
 */

// ========================================
// REMARK PLUGINS (Process Markdown AST)
// ========================================

export { default as remarkTags } from "./remark/tags.js";
export { default as remarkStandard } from "./remark/standard.js";
export { default as remarkEscapeCode } from "./remark/escape-code.js";
export { default as remarkFixDates } from "./remark/fix-dates.js";
export { default as remarkObsidianLinks } from "./remark/obsidian-links.js";
export { default as remarkBacklinks } from "./remark/backlinks.js";
export { default as remarkSyntax } from "./remark/syntax.js";
export { default as remarkFrontmatterDefaults } from "./remark/frontmatter-defaults.js";

// ========================================
// REHYPE PLUGINS (Process HTML AST)
// ========================================

export { default as rehypeTypography } from "./rehype/typography.js";
export { default as rehypeStandard } from "./rehype/standard.js";

// ========================================
// CONVENIENCE GROUPS
// ========================================

/**
 * Default remark plugin configuration for Standard Framework
 * @param {Object} config - Configuration object from Standard integration
 * @returns {Array} Array of [plugin, options] tuples
 */
export function getDefaultRemarkPlugins(config = {}) {
  const plugins = [
    [remarkTags, config.tags || {}],
    [remarkStandard, config.standard || {}],
    [remarkEscapeCode, config || {}],
    [remarkFixDates, config.dateFields || {}],
  ];

  if (config.backlinks !== false) {
    plugins.push([
      remarkBacklinks,
      { verbose: config.verbose, ...config.backlinks },
    ]);
  }

  plugins.push([remarkObsidianLinks, {}]);
  plugins.push([remarkSyntax, config.syntax || {}]);

  return plugins;
}

/**
 * Default rehype plugin configuration for Standard Framework
 * @param {Object} config - Configuration object from Standard integration
 * @returns {Array} Array of [plugin, options] tuples
 */
export function getDefaultRehypePlugins(config = {}) {
  return [
    [
      rehypeTypography,
      {
        defaultLocale: config.locale?.language || config.language || "en",
        ...config.typography,
      },
    ],
    [rehypeStandard, config.html || {}],
  ];
}
