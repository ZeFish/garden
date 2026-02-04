/**
 * Typography Plugins Index
 * 
 * Central registry for all typography transformation plugins.
 * Import this file to initialize the typography system.
 * 
 * @module typography
 */

import { registerTypographyPlugin } from './manager';

// Import all typography plugins
import * as Syntax from './syntax';
import * as ObsidianComments from './obsidian-comments';
import * as Tags from './tags';
import * as Wikilinks from './wikilinks';
import * as Punctuation from './punctuation';
import * as Quotes from './quotes';
import * as Fractions from './fractions';
import * as Arrows from './arrows';
import * as Spacing from './spacing';
import * as Orphans from './orphans';

/**
 * Initialize all typography plugins
 * This should be called once at application startup
 * 
 * @returns {void}
 */
export function initializeTypographyPlugins() {
  // Pre-processing (runs before markdown parsing)
  registerTypographyPlugin('typography-syntax', Syntax); // ::syntax patterns (must run first)
  registerTypographyPlugin('typography-obsidian-comments', ObsidianComments);

  // Markdown-it integration (custom syntax)
  registerTypographyPlugin('typography-tags', Tags);
  registerTypographyPlugin('typography-wikilinks', Wikilinks);

  // Post-processing (runs after HTML generation)
  registerTypographyPlugin('typography-punctuation', Punctuation);
  registerTypographyPlugin('typography-quotes', Quotes);
  registerTypographyPlugin('typography-fractions', Fractions);
  registerTypographyPlugin('typography-arrows', Arrows);
  registerTypographyPlugin('typography-spacing', Spacing);
  registerTypographyPlugin('typography-orphans', Orphans);
}

// Re-export manager functions for external use
export {
  registerTypographyPlugin,
  runPreProcessing,
  runPostProcessing,
  getMarkdownItPlugins,
  getAllTypographyPlugins,
  clearTypographyPlugins,
} from './manager';

// Re-export configuration
export {
  typographyRules,
  globalSymbols,
  orphanWords,
  fractionMap,
  protectionPatterns,
  getRulesForLocale,
  getOrphanWordsForLocale,
  defaultConfig,
} from './config';
