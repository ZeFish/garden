/**
 * @stnd/modules/manual — Shared documentation engine, rendering, search,
 * and source-code doc extractors.
 */

export {
  publishState,
  stampPublish,
  pagesFromGlob,
  createManual,
} from "./engine.js";

export {
  decodeHtmlEntities,
  extractHeadings,
  stripLeadingH1,
  renderManualPage,
} from "./render.js";

export {
  toPlainText,
  buildSearchIndex,
  createSearchIndexResponse,
} from "./search.js";

export {
  BLOCK_RE,
  braceBody,
  blockToMarkdown,
  parseDocBlocks,
  isIntentionalDoc,
  docBlocksToMarkdown,
} from "./doc-comments.js";

export {
  scssDocsToMarkdown,
  scssGeneratorsToMarkdown,
  extractUtilitySections,
  scssLiteralClassesToMarkdown,
} from "./scss-docs.js";

export { componentDocsToMarkdown } from "./ui-docs.js";

export {
  escapeHtml,
  safeStyleCss,
  compileThemeMarkdownToCss,
  compileFrontmatterOverridesToCss,
  MANUAL_SHELL_CSS,
  renderStandaloneHtml,
  relPath,
  rewriteInternalLinks,
  buildStaticSiteFiles,
} from "./static-html.js";
