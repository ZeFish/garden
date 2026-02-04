/**
 * Typography Plugin: Orphan Prevention
 * 
 * Prevents orphans—short words left alone at the end of a line.
 * Uses non-breaking spaces after common short words.
 * 
 * **Why this matters**: Orphans (like "the" or "a" alone on a line) create
 * awkward line breaks that reduce readability. This is a core principle of
 * professional typesetting.
 * 
 * **How it works**: Replaces regular spaces after short words (articles,
 * prepositions, conjunctions) with non-breaking spaces, forcing the next
 * word to stay with them.
 * 
 * **Locale-aware**: Each language has its own set of orphan words.
 * 
 * @plugin typography-orphans
 * @stage post
 */

import { getRulesForLocale, getOrphanWordsForLocale } from './config.js';

export const detect = () => true;

export const transform = (html, context = {}) => {
  const { locale = 'en' } = context;
  const rules = getRulesForLocale(locale);
  const orphanWordList = getOrphanWordsForLocale(locale);
  
  let result = html;
  
  // For each orphan word, replace space after it with non-breaking space
  // BUT: Only in text content, not inside HTML tags
  // 
  // Strategy: Split on HTML tags, process text segments only, then reassemble
  orphanWordList.forEach((word) => {
    // Split HTML into tags and text segments
    // This regex captures everything: text between tags and the tags themselves
    const segments = result.split(/(<[^>]+>)/g);
    
    // Process only the text segments (odd indices after split)
    for (let i = 0; i < segments.length; i++) {
      // Skip HTML tag segments (they contain < and >)
      if (segments[i].startsWith('<') && segments[i].endsWith('>')) {
        continue;
      }
      
      // Apply orphan prevention to text segments only
      // Match word boundary, the word (case-insensitive), and following space
      // Use a replacer function to preserve the original case of the matched word
      const regex = new RegExp(`\\b(${word})\\s+`, 'gi');
      segments[i] = segments[i].replace(regex, (match, capturedWord) => {
        // capturedWord preserves the original case (e.g., "A" vs "a")
        return capturedWord + rules.nonBreakingSpace;
      });
    }
    
    result = segments.join('');
  });
  
  return result;
};

export const metadata = {
  name: 'Orphan Prevention',
  id: 'typography-orphans',
  description: 'Prevents orphan words at line ends using non-breaking spaces',
  version: '1.0.0',
  stage: 'post',
  priority: 40,
  locale: 'all',
};
