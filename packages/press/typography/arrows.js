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

import { globalSymbols } from "./config.js";

export const detect = () => true;

export const transform = (html) => {
  // Split HTML into tags and text
  const parts = html.split(/(<[^>]+>)/g);

  return parts
    .map((part) => {
      // Skip HTML tags
      if (part.startsWith("<") && part.endsWith(">")) {
        return part;
      }

      let text = part;
      // Arrows (handle both plain and HTML entities)
      text = text.replace(/-&gt;/g, globalSymbols.rightArrow); // HTML entity version
      text = text.replace(/->/g, globalSymbols.rightArrow); // Plain version
      text = text.replace(/&lt;-/g, globalSymbols.leftArrow); // HTML entity version
      text = text.replace(/<-/g, globalSymbols.leftArrow); // Plain version

      // Legal symbols (case-insensitive)
      text = text.replace(/\(c\)/gi, globalSymbols.copyright);
      text = text.replace(/\(r\)/gi, globalSymbols.registered);
      text = text.replace(/\(tm\)/gi, globalSymbols.trademark);

      return text;
    })
    .join("");
};

export const metadata = {
  name: "Arrows & Symbols",
  id: "typography-arrows",
  description:
    "Replaces ASCII arrows and symbols with proper Unicode characters",
  version: "1.0.0",
  stage: "post",
  priority: 25,
  locale: "all",
};
