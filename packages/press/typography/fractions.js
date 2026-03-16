/**
 * Typography Plugin: Fractions
 *
 * Replaces ASCII fractions with proper Unicode fraction characters.
 *
 * **Transformations**:
 * - `1/2` → ½
 * - `3/4` → ¾
 * - `1/8` → ⅛
 *
 * **Why this matters**: Proper fractions are single glyphs with better spacing
 * and readability than slash-separated numbers. They're professional.
 *
 * **Note**: Only replaces common fractions when they appear as standalone
 * tokens (surrounded by whitespace or punctuation) to avoid false positives
 * like dates (1/2/2024) or file paths.
 *
 * @plugin typography-fractions
 * @stage post
 */

import { fractionMap } from "./config.js";
import { transformSafeText } from "./utils.js";

export const detect = () => true;

export const transform = (html) => {
  return transformSafeText(html, (text) => {
    // Replace each fraction from our map
    // Use word boundaries to avoid matching dates or paths
    Object.entries(fractionMap).forEach(([ascii, unicode]) => {
      const regex = new RegExp(
        `(?<=^|\\s)${ascii.replace("/", "\\/")}(?=\\s|$|[,.;:!?])`,
        "g",
      );
      text = text.replace(regex, unicode);
    });
    return text;
  });
};

export const metadata = {
  name: "Fractions",
  id: "typography-fractions",
  description:
    "Replaces ASCII fractions (1/2) with proper Unicode characters (½)",
  version: "1.0.0",
  stage: "post",
  priority: 20,
  locale: "all",
};
