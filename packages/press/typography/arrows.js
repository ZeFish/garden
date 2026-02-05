/**
 * Typography Plugin: Arrows & Symbols
 * 
 * Replaces ASCII arrow sequences and common symbols with proper Unicode characters.
 * 
 * **Transformations**:
 * - `->` → →
 * - `<-` → ←
 * - `(c)` → ©
 * - `(r)` → ®
 * - `(tm)` → ™
 * 
 * **Why this matters**: ASCII arrows are programmer conveniences. Proper arrows
 * and symbols are semantically correct and visually clearer.
 * 
 * @plugin typography-arrows
 * @stage post
 */

import { globalSymbols } from './config.js';

export const detect = () => true;

export const transform = (html) => {
  let result = html;
  
  // Arrows (handle both plain and HTML entities)
  result = result.replace(/-&gt;/g, globalSymbols.rightArrow); // HTML entity version
  result = result.replace(/->/g, globalSymbols.rightArrow);    // Plain version
  result = result.replace(/&lt;-/g, globalSymbols.leftArrow);  // HTML entity version
  result = result.replace(/<-/g, globalSymbols.leftArrow);     // Plain version
  
  // Legal symbols (case-insensitive)
  result = result.replace(/\(c\)/gi, globalSymbols.copyright);
  result = result.replace(/\(r\)/gi, globalSymbols.registered);
  result = result.replace(/\(tm\)/gi, globalSymbols.trademark);
  
  return result;
};

export const metadata = {
  name: 'Arrows & Symbols',
  id: 'typography-arrows',
  description: 'Replaces ASCII arrows and symbols with proper Unicode characters',
  version: '1.0.0',
  stage: 'post',
  priority: 25,
  locale: 'all',
};
