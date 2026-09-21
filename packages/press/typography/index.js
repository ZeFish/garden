/**
 * Typography Plugins Index
 *
 * Central registry for all typography transformation plugins.
 * Import this file to initialize the typography system.
 *
 * @module typography
 */

import { registerTypographyPlugin } from "./manager.js";

// Import all typography plugins
import * as Syntax from "./syntax.js";
import * as ObsidianComments from "./obsidian-comments.js";
import * as CalloutComments from "./callout-comments.js";
import * as ObsidianBlocks from "./obsidian-blocks.js";
import * as ExternalLinks from "./external-links.js";
import * as Images from "./images.js";
import * as Tags from "./tags.js";
import * as Tasks from "./tasks.js";
import * as Highlight from "./highlight.js";
import * as Wikilinks from "./wikilinks.js";
import * as Punctuation from "./punctuation.js";
import * as Quotes from "./quotes.js";
import * as Fractions from "./fractions.js";
import * as Arrows from "./arrows.js";
import * as Spacing from "./spacing.js";
import * as Orphans from "./orphans.js";
import * as Cleanup from "./cleanup.js";
import * as Connections from "./connections.js";

/**
 * Initialize all typography plugins
 * This should be called once at application startup
 *
 * @returns {void}
 */
export function initializeTypographyPlugins() {
  // Pre-processing (runs before markdown parsing)
  registerTypographyPlugin("typography-syntax", Syntax); // ::syntax patterns (must run first)
  registerTypographyPlugin("typography-obsidian-comments", ObsidianComments);
  registerTypographyPlugin("typography-callout-comments", CalloutComments);

  // Markdown-it integration (custom syntax)
  registerTypographyPlugin("typography-obsidian-blocks", ObsidianBlocks);
  registerTypographyPlugin("typography-external-links", ExternalLinks);
  registerTypographyPlugin("typography-images", Images);
  registerTypographyPlugin("typography-tags", Tags);
  registerTypographyPlugin("typography-tasks", Tasks);
  registerTypographyPlugin("typography-highlight", Highlight);
  registerTypographyPlugin("typography-wikilinks", Wikilinks);

  // Post-processing (runs after HTML generation)
  registerTypographyPlugin("typography-punctuation", Punctuation);
  registerTypographyPlugin("typography-quotes", Quotes);
  registerTypographyPlugin("typography-fractions", Fractions);
  registerTypographyPlugin("typography-arrows", Arrows);
  registerTypographyPlugin("typography-spacing", Spacing);
  registerTypographyPlugin("typography-orphans", Orphans);
  registerTypographyPlugin("typography-cleanup", Cleanup);
  registerTypographyPlugin("typography-connections", Connections);
}

// Re-export manager functions for external use
export {
  registerTypographyPlugin,
  runPreProcessing,
  runPostProcessing,
  getMarkdownItPlugins,
  getAllTypographyPlugins,
  clearTypographyPlugins,
} from "./manager.js";

// Re-export specific syntax utilities

// Re-export configuration
export {
  typographyRules,
  globalSymbols,
  orphanWords,
  fractionMap,
  protectionPatterns,
  getRulesForLocale,
  getOrphanWordsForLocale,
  normalizeLocale,
  defaultConfig,
} from "./config.js";
