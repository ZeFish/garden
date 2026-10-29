/**
 * The reading-time estimate of a text.
 *
 * Words are runs of non-whitespace; minutes are whole (rounded down), so a short text reads
 * "less than 1 minute".
 *
 * @param {string} text
 * @param {{ wordsPerMinute?: number, prefix?: string, suffix?: string }} [options]
 * @returns {{ minutes: number, words: number, label: string } | null} `null` when there is no text.
 */
export function readingTime(text, { wordsPerMinute = 225, prefix = " - ", suffix = "" } = {}) {
  if (!text || typeof text !== "string") return null;
  const words = text.split(/\s+/g).filter((word) => word.length > 0).length;
  const minutes = Math.floor(words / wordsPerMinute);
  const phrase = minutes === 1 ? "1 minute" : minutes > 1 ? `${minutes} minutes` : "less than 1 minute";
  return { minutes, words, label: `${prefix}${phrase}${suffix}` };
}
