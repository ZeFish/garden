"use strict";

const CHAT_UI_NOISE_RE =
  /^(?:copy|copy code|copied!?|regenerate|retry|edit|share|good response|bad response|thumbs up|thumbs down|like|dislike|read aloud|more)$/i;
const TIMESTAMP_LINE_RE =
  /^(?:\[?\d{1,2}:\d{2}(?::\d{2})?(?:\s?[ap]m)?\]?|\d{4}-\d{2}-\d{2}\s+\d{1,2}:\d{2}(?::\d{2})?)$/i;
const SPEAKER_LINE_RE =
  /^(?:(you(?:\s+said)?|vous(?:\s+avez\s+dit)?|moi|me|user)|(gemini(?:\s+said)?|chatgpt|claude|assistant|ai|ia))\s*:?\s*(.*)$/i;
const STRUCTURAL_LINE_RE =
  /^(?:#{1,6}\s|>\s?|[-*+]\s|\d+[.)]\s|\|\s?|---|___|\*\*\*|```)/;

/**
 * Split leading YAML frontmatter from note body so metadata is never altered.
 * @param {string} raw
 * @returns {{ frontmatter: string, body: string }}
 */
function splitFrontmatter(raw) {
  const match = raw.match(/^(---\r?\n[\s\S]*?\r?\n---\r?\n?)/);
  if (!match) return { frontmatter: "", body: raw };
  return {
    frontmatter: match[1],
    body: raw.slice(match[1].length),
  };
}

/**
 * Normalize a speaker label into a consistent bold heading.
 * @param {string | undefined} userLabel
 * @param {string | undefined} assistantLabel
 * @returns {string}
 */
function formatSpeakerHeading(userLabel, assistantLabel) {
  if (userLabel) {
    return /^you/i.test(userLabel) ? "**You**" : "**Moi**";
  }
  const raw = (assistantLabel || "Assistant").replace(/\s+said$/i, "").trim();
  if (/^gemini/i.test(raw)) return "**Gemini**";
  if (/^chatgpt/i.test(raw)) return "**ChatGPT**";
  if (/^claude/i.test(raw)) return "**Claude**";
  return `**${raw.charAt(0).toUpperCase()}${raw.slice(1)}**`;
}

/**
 * Remove common spoken filler words without altering sentence meaning.
 * @param {string} text
 * @returns {string}
 */
function removeFillerWords(text) {
  return text
    .replace(/\b(?:euh+|hum+|ben|genre|tsé)\s*,?\s+/gi, "")
    .replace(/\s{2,}/g, " ");
}

/**
 * Clean a raw chat copy-paste or voice transcript into Standard Markdown.
 * @param {string} input
 * @param {{ unwrapLines?: boolean, stripFillerWords?: boolean }} [options]
 * @returns {string}
 */
function cleanTranscriptOrChat(input, options = {}) {
  const { unwrapLines = true, stripFillerWords = false } = options;
  if (!input || !input.trim()) return input;

  const { frontmatter, body } = splitFrontmatter(input);
  const lines = body.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ").split("\n");

  const normalized = [];
  let inCodeFence = false;
  let speakerCount = 0;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      normalized.push(rawLine.replace(/[ \t]+$/, ""));
      continue;
    }

    if (inCodeFence) {
      normalized.push(rawLine);
      continue;
    }

    if (CHAT_UI_NOISE_RE.test(trimmed) || TIMESTAMP_LINE_RE.test(trimmed)) {
      continue;
    }

    const speakerMatch = trimmed.match(SPEAKER_LINE_RE);
    if (speakerMatch) {
      const [, userPart, assistantPart, inlineText] = speakerMatch;
      if (speakerCount > 0) {
        normalized.push("", "---", "");
      }
      speakerCount += 1;
      normalized.push(formatSpeakerHeading(userPart, assistantPart), "");
      if (inlineText && inlineText.trim()) {
        normalized.push(inlineText.trim());
      }
      continue;
    }

    let line = rawLine
      .replace(/[ \t]+$/, "")
      .replace(/^\s*[•◦▪‣]\s+/, "- ")
      .replace(/^\s*[-*+]\s{2,}/, "- ");

    if (stripFillerWords && !STRUCTURAL_LINE_RE.test(line.trim())) {
      line = removeFillerWords(line);
    }

    normalized.push(line);
  }

  const output = unwrapLines ? mergeWrappedParagraphLines(normalized) : normalized;

  const cleanedBody = output
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!frontmatter) return cleanedBody + "\n";
  const sep = frontmatter.endsWith("\n") ? "" : "\n";
  return `${frontmatter}${sep}\n${cleanedBody}\n`;
}

/**
 * Join hard-wrapped lines inside plain paragraphs while preserving structure.
 * @param {string[]} lines
 * @returns {string[]}
 */
function mergeWrappedParagraphLines(lines) {
  const result = [];
  let inCodeFence = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      inCodeFence = !inCodeFence;
      result.push(line);
      continue;
    }

    if (inCodeFence || trimmed === "") {
      result.push(line);
      continue;
    }

    const prev = result[result.length - 1];
    const canJoin =
      prev !== undefined &&
      prev.trim() !== "" &&
      !STRUCTURAL_LINE_RE.test(trimmed) &&
      !STRUCTURAL_LINE_RE.test(prev.trim()) &&
      !/^\*\*(?:You|Moi|Gemini|ChatGPT|Claude|Assistant|Ai|Ia)\*\*$/.test(prev.trim()) &&
      !/[.!?:;»)"']$/.test(prev.trim());

    if (canJoin) {
      result[result.length - 1] = `${prev.trimEnd()} ${trimmed}`;
    } else {
      result.push(trimmed);
    }
  }

  return result;
}

module.exports = {
  cleanTranscriptOrChat,
  splitFrontmatter,
};
