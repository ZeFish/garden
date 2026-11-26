"use strict";

const { Notice } = require("obsidian");
const { parseFolderList, isInFolderList } = require("../../utils/folders.js");
const { escapeRegex, getSearchableContent } = require("./mentions-utils.js");

// ─── Engine: Find Outgoing Unlinked Mentions ─────────────────────────────────

const aliasCache = new Map();

function getFileAliases(app, file) {
  if (aliasCache.has(file.path)) {
    return aliasCache.get(file.path);
  }
  const cache = app.metadataCache.getFileCache(file);
  const aliases = [];
  if (cache?.frontmatter?.aliases) {
    const a = cache.frontmatter.aliases;
    if (Array.isArray(a)) aliases.push(...a);
    else if (typeof a === "string") aliases.push(...a.split(",").map((s) => s.trim()));
  }
  if (cache?.frontmatter?.alias) {
    const a = cache.frontmatter.alias;
    if (Array.isArray(a)) aliases.push(...a);
    else if (typeof a === "string") aliases.push(...a.split(",").map((s) => s.trim()));
  }
  const res = aliases.filter(Boolean);
  aliasCache.set(file.path, res);
  return res;
}

const RESERVED_FILENAMES = new Set([
  "readme",
  "license",
  "licence",
  "changelog",
  "changes",
  "todo",
  "index",
  "private",
  "note",
  "notes",
  "untitled",
  "sans titre",
  "scratchpad",
  "log",
  "logs",
  "journal",
  "template",
  "templates",
  "draft",
  "drafts",
  "archive",
  "archives",
]);

const COMMON_STOPWORDS = new Set([
  "jour",
  "note",
  "base",
  "page",
  "text",
  "texte",
  "type",
  "item",
  "tout",
  "tous",
  "bien",
  "faire",
  "fait",
  "voir",
  "avec",
  "sans",
  "pour",
  "dans",
  "plus",
  "mais",
  "comme",
  "importe",
  "aura",
  "avoir",
  "etre",
  "peut",
  "dire",
  "mode",
  "meta",
  "info",
  "data",
  "true",
  "false",
  "null",
]);

function isFileIgnoredForMycelium(file, plugin, parsedExcluded = null) {
  if (!file?.path) return true;
  const p = file.path.toLowerCase();
  if (p.startsWith(".trash/") || p.includes("/.trash/")) return true;
  if (p.startsWith("templates/") || p.includes("/templates/") || p.startsWith("_templates/")) return true;
  if (p.startsWith("archive/") || p.includes("/archive/") || p.startsWith("archives/")) return true;

  if (RESERVED_FILENAMES.has(file.basename.toLowerCase())) return true;

  // The Garden-wide ignore list (Settings → Garden, or right-click a folder).
  const excluded = parsedExcluded || parseFolderList(plugin?.settings?.excludedFolders);
  if (isInFolderList(file.path, excluded)) {
    return true;
  }

  // Also check tag `#backlink-exclude`
  const cache = plugin?.app?.metadataCache?.getFileCache(file);
  const tags = [];
  if (cache?.tags) tags.push(...cache.tags.map((t) => t.tag.toLowerCase().replace(/^#/, "")));
  if (cache?.frontmatter?.tags) {
    const ft = cache.frontmatter.tags;
    if (Array.isArray(ft)) tags.push(...ft.map((t) => String(t).toLowerCase().replace(/^#/, "")));
    else if (typeof ft === "string") tags.push(...ft.split(",").map((t) => t.trim().toLowerCase().replace(/^#/, "")));
  }
  if (tags.includes("backlink-exclude")) return true;

  return false;
}

const COMMON_FRENCH_IDIOMS = [
  /\b(?:mise|mis|mettre|met|mettait|foutre|foutu)\s+à\s+la\s+porte\b/gi,
  /\b(?:prendre|pris|prend)\s+la\s+porte\b/gi,
  /\b(?:au\s+bout\s+du\s+compte)\b/gi,
  /\b(?:de\s+temps\s+en\s+temps)\b/gi,
  /\b(?:coup\s+de\s+main)\b/gi,
];

async function findOutgoingUnlinkedMentions(app, activeFile, plugin = null) {
  const parsedExcluded = parseFolderList(plugin?.settings?.excludedFolders);
  if (isFileIgnoredForMycelium(activeFile, plugin, parsedExcluded)) return [];
  const rawContent = await app.vault.cachedRead(activeFile);
  const content = getSearchableContent(rawContent);
  const files = app.vault.getMarkdownFiles();
  const suggestions = [];
  const seenBasenames = new Set();
  const seenTerms = new Set();

  // Find boundaries of common idioms to avoid false positives (e.g. "mise à la porte")
  const idiomRanges = [];
  for (const idiomRegex of COMMON_FRENCH_IDIOMS) {
    idiomRegex.lastIndex = 0;
    let im;
    while ((im = idiomRegex.exec(content)) !== null) {
      idiomRanges.push({ start: im.index, end: im.index + im[0].length });
    }
  }

  // Lowercased once: lets us reject most notes with a plain substring test
  // instead of compiling a RegExp per note title (thousands per scan).
  const contentLower = content.toLowerCase();

  let count = 0;
  for (const file of files) {
    if (++count % 80 === 0) {
      // Yield to the event loop periodically so mobile gesture / UI animations stay smooth
      await new Promise((r) => setTimeout(r, 0));
    }
    if (file.path === activeFile.path) continue;

    const baseNameLower = file.basename.toLowerCase();
    if (seenBasenames.has(baseNameLower)) continue;

    // Fast rejection: check basename in text first; only query alias cache if necessary
    const baseMatches = contentLower.includes(baseNameLower);
    const aliases = getFileAliases(app, file);
    if (!baseMatches && aliases.length === 0) continue;

    const matchedAliases = aliases.filter((a) => contentLower.includes(String(a).toLowerCase()));
    if (!baseMatches && matchedAliases.length === 0) continue;

    const termsToCheck = baseMatches ? [file.basename, ...matchedAliases] : matchedAliases;

    if (isFileIgnoredForMycelium(file, plugin, parsedExcluded)) continue;

    // Check if it's already explicitly linked in outgoing OR incoming links
    const outgoing = app.metadataCache.resolvedLinks[activeFile.path] || {};
    if (outgoing.hasOwnProperty(file.path)) continue;
    const incoming = app.metadataCache.resolvedLinks[file.path] || {};
    if (incoming.hasOwnProperty(activeFile.path)) continue;

    let matchFound = false;
    let matchedTerm = "";

    for (const term of termsToCheck) {
      const termLower = term.toLowerCase().trim();
      if (termLower.length < 3) continue; // Skip very short words to avoid noise
      if (COMMON_STOPWORDS.has(termLower)) continue; // Skip common language words
      if (RESERVED_FILENAMES.has(termLower)) continue; // Skip technical words
      if (seenTerms.has(termLower)) continue;

      const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
      let rawMatch;
      let validMatchCount = 0;

      while ((rawMatch = regex.exec(content)) !== null) {
        const mStart = rawMatch.index;
        const mEnd = mStart + rawMatch[0].length;

        // Skip if inside existing wikilink or markdown link
        const searchStart = Math.max(0, mStart - 100);
        const searchEnd = Math.min(content.length, mEnd + 100);
        const context = content.slice(searchStart, searchEnd);
        const relStart = mStart - searchStart;
        const relEnd = relStart + rawMatch[0].length;
        const before = context.slice(0, relStart);
        const after = context.slice(relEnd);

        if (before.lastIndexOf("[[") > before.lastIndexOf("]]") && after.indexOf("]]") !== -1) {
          continue;
        }
        if (before.lastIndexOf("[") > before.lastIndexOf("]") && after.indexOf(")") !== -1) {
          continue;
        }

        // Skip if match falls entirely inside an idiomatic expression
        const isIdiom = idiomRanges.some((r) => mStart >= r.start && mEnd <= r.end);
        if (isIdiom) continue;

        validMatchCount++;
      }

      if (validMatchCount > 0) {
        matchFound = true;
        matchedTerm = term;
        break;
      }
    }

    if (matchFound) {
      seenBasenames.add(baseNameLower);
      seenTerms.add(matchedTerm.toLowerCase().trim());
      suggestions.push({ file, term: matchedTerm });
    }
  }

  // Post-filter: Longer terms win over sub-terms (e.g. "La peur du jugement" wins over "Jugement"
  // if "Jugement" does not appear anywhere else on its own in the document)
  const filteredSuggestions = [];
  suggestions.sort((a, b) => (b.term?.length || 0) - (a.term?.length || 0));

  for (let i = 0; i < suggestions.length; i++) {
    const current = suggestions[i];
    let isSubMatchOnly = false;

    for (const accepted of filteredSuggestions) {
      if (accepted.term.toLowerCase().includes(current.term.toLowerCase())) {
        const withoutAccepted = content.replace(
          new RegExp(`\\b${escapeRegex(accepted.term)}\\b`, "gi"),
          " "
        );
        const currentRegex = new RegExp(
          `\\b${escapeRegex(current.term)}\\b`,
          "gi"
        );
        if (!currentRegex.test(withoutAccepted)) {
          isSubMatchOnly = true;
          break;
        }
      }
    }

    if (!isSubMatchOnly) {
      filteredSuggestions.push(current);
    }
  }

  return filteredSuggestions;
}

async function createMentionLink(app, activeFile, suggestion) {
  const content = await app.vault.read(activeFile);
  const previousContent = content;
  const searchableContent = getSearchableContent(content);
  const term = suggestion.term;

  // We want to replace the LAST occurrence of the term that is not inside a link and not a frontmatter key.
  // We match against searchableContent so frontmatter property keys are masked out.
  const regex = new RegExp(`\\b${escapeRegex(term)}\\b`, "gi");
  let match;
  const allMatches = [];
  while ((match = regex.exec(searchableContent)) !== null) {
    allMatches.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
  }

  // Find link boundaries
  const linkBoundaries = [];
  const linkRegex = /(\[\[.*?\]\])|(\[.*?\]\(.*?\))/g;
  let lMatch;
  while ((lMatch = linkRegex.exec(content)) !== null) {
    linkBoundaries.push({ start: lMatch.index, end: lMatch.index + lMatch[0].length });
  }

  // Iterate backwards to find the last valid match
  let targetMatch = null;
  for (let i = allMatches.length - 1; i >= 0; i--) {
    const m = allMatches[i];
    let isInsideLink = false;
    for (const b of linkBoundaries) {
      if (m.start >= b.start && m.end <= b.end) {
        isInsideLink = true;
        break;
      }
    }
    if (!isInsideLink) {
      targetMatch = m;
      break;
    }
  }

  if (targetMatch) {
    const before = content.substring(0, targetMatch.start);
    const after = content.substring(targetMatch.end);
    // If the matched text exactly matches the basename, link cleanly as [[Basename]].
    // Otherwise, preserve sentence casing or alias as [[Basename|term]].
    let linkStr = `[[${suggestion.file.basename}]]`;
    if (suggestion.file.basename !== targetMatch.text) {
      linkStr = `[[${suggestion.file.basename}|${targetMatch.text}]]`;
    }

    const newContent = before + linkStr + after;
    await app.vault.modify(activeFile, newContent);

    // Interactive Notice with instant Undo button
    const notice = new Notice("", 7000);
    const nEl = notice.noticeEl;
    nEl.empty();
    nEl.createSpan({ text: `Linked: "${term}" → [[${suggestion.file.basename}]]` });

    const undoBtn = nEl.createEl("button", {
      text: "Undo",
      cls: "stnd-panel-btn stnd-panel-btn-secondary",
    });
    undoBtn.style.cssText =
      "margin-left: 8px; padding: 2px 8px; font-size: 11px; height: 22px;";

    undoBtn.addEventListener("click", async () => {
      await app.vault.modify(activeFile, previousContent);
      notice.hide();
      new Notice(`Link undone: "${term}"`);
      if (typeof window.stndRefreshMycelium === "function") {
        window.stndRefreshMycelium();
      }
      if (typeof window.stndPanelRefreshLinks === "function") {
        window.stndPanelRefreshLinks();
      }
    });
  } else {
    new Notice(`Could not find a valid match for "${term}".`);
  }
}

module.exports = {
  aliasCache,
  getFileAliases,
  isFileIgnoredForMycelium,
  findOutgoingUnlinkedMentions,
  createMentionLink,
};
