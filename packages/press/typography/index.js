/**
 * Typography Folios Index
 * 
 * Central registry for all typography transformation folios.
 * Import this file to initialize the typography system.
 * 
 * @module typography
 */

import { registerTypographyFolio } from './manager.js';

// Import all typography folios
import * as Syntax from './syntax.js';
import * as ObsidianComments from './obsidian-comments.js';
import * as Tags from './tags.js';
import * as Wikilinks from './wikilinks.js';
import * as Punctuation from './punctuation.js';
import * as Quotes from './quotes.js';
import * as Fractions from './fractions.js';
import * as Arrows from './arrows.js';
import * as Spacing from './spacing.js';
import * as Orphans from './orphans.js';

/**
 * Initialize all typography folios
 * This should be called once at application startup
 * 
 * @returns {void}
 */
export function initializeTypographyFolios() {
  // Pre-processing (runs before markdown parsing)
  registerTypographyFolio('typography-syntax', Syntax); // ::syntax patterns (must run first)
  registerTypographyFolio('typography-obsidian-comments', ObsidianComments);

  // Markdown-it integration (custom syntax)
  registerTypographyFolio('typography-tags', Tags);
  registerTypographyFolio('typography-wikilinks', Wikilinks);

  // Post-processing (runs after HTML generation)
  registerTypographyFolio('typography-punctuation', Punctuation);
  registerTypographyFolio('typography-quotes', Quotes);
  registerTypographyFolio('typography-fractions', Fractions);
  registerTypographyFolio('typography-arrows', Arrows);
  registerTypographyFolio('typography-spacing', Spacing);
  registerTypographyFolio('typography-orphans', Orphans);
}

// Re-export manager functions for external use
export {
  registerTypographyFolio,
  runPreProcessing,
  runPostProcessing,
  getMarkdownItFolios,
  getAllTypographyFolios,
  clearTypographyFolios,
} from './manager.js';

// Re-export specific syntax utilities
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
  defaultConfig,
} from './config.js';
