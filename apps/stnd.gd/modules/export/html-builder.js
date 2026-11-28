/**
 * Offline HTML builder for Standard Garden notes and full-garden archives.
 * Powered by `@stnd/modules/manual/static-html`, `@stnd/styles/css`, and `@stnd/themes`.
 */

import standardCss from "@stnd/styles/dist/standard.css.js";
import { Press } from "@stnd/press";
import { sanitizeFilename, makeUniqueFilename } from "@stnd/utils";
import { renderManualPage } from "@stnd/modules/manual/render";
import {
  compileThemeMarkdownToCss,
  compileFrontmatterOverridesToCss,
  renderStandaloneHtml,
  buildStaticSiteFiles,
} from "@stnd/modules/manual/static-html";
import { zipSync, strToU8 } from "fflate";

import.meta.glob = import.meta.glob || (() => ({}));

const themeGlob = import.meta.glob("../../../../packages/themes/*/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
});

const themeMarkdownById = new Map();
for (const [filepath, raw] of Object.entries(themeGlob)) {
  const match = filepath.match(/themes\/([^/]+)\/([^/]+)\.md$/i);
  if (match && match[1].toLowerCase() === match[2].toLowerCase()) {
    themeMarkdownById.set(match[1].toLowerCase(), raw);
  }
}

const compiledThemeCache = new Map();

/** Compile a built-in theme note into CSS (cached). */
export function getThemeCss(themeId) {
  const id = String(themeId || "").trim().toLowerCase();
  if (!id || id === "standard" || id === "default") return "";
  if (compiledThemeCache.has(id)) return compiledThemeCache.get(id);
  const md = themeMarkdownById.get(id);
  const css = md ? compileThemeMarkdownToCss(md, { themeId: id }) : "";
  compiledThemeCache.set(id, css);
  return css;
}

/**
 * Compile a single Standard Garden note into a self-contained offline `.html` document.
 *
 * @param {object} noteRaw
 * @param {{ defaultTheme?: string }} [options]
 * @returns {Promise<{ html: string, filename: string }>}
 */
export async function buildNoteStandaloneHtml(
  noteRaw,
  { defaultTheme = "garden" } = {},
) {
  const content = noteRaw?.content || "";
  const rendered = await renderManualPage(content, { stripH1: true });
  const title =
    noteRaw?.title?.trim() || rendered.title || noteRaw?.slug || "Untitled";
  const theme =
    rendered.frontmatter?.theme ||
    noteRaw?._designDefaults?.theme ||
    defaultTheme;
  const themeCss = getThemeCss(theme);
  const noteCss = compileFrontmatterOverridesToCss(rendered.frontmatter);

  const html = renderStandaloneHtml({
    title,
    description: rendered.description,
    html: rendered.html,
    theme,
    standardCss,
    themeCss,
    noteCss,
    headings: rendered.headings,
    showToc: rendered.headings.length >= 2,
    footerNote: "Exported from Standard Garden",
  });

  const baseName =
    noteRaw?.title?.trim() ||
    noteRaw?.slug?.split("/").pop() ||
    noteRaw?.nano_id ||
    "note";
  const filename = `${sanitizeFilename(baseName) || "note"}.html`;
  return { html, filename };
}

/**
 * Build a portable offline HTML website archive (`.zip`) from a user's notes.
 *
 * @param {Array<object>} notes
 * @param {{ title?: string, username?: string, defaultTheme?: string }} [options]
 * @returns {Promise<Uint8Array>}
 */
export async function buildGardenOfflineZip(
  notes,
  { title, username = "garden", defaultTheme = "garden" } = {},
) {
  const used = new Set();
  const pages = [];

  for (const note of notes) {
    const rawSlug = String(note?.slug || "")
      .replace(/^\/+|\/+$/g, "")
      .replace(/\.md$/i, "");
    const fallbackName = sanitizeFilename(
      note?.title || note?.nano_id || "note",
      note?.nano_id,
    );
    const candidate = rawSlug
      ? rawSlug
          .split("/")
          .map((seg) => sanitizeFilename(seg) || "note")
          .join("/")
      : fallbackName;
    const uniqueSlug = makeUniqueFilename(candidate || "note", used);
    used.add(uniqueSlug);

    const press = new Press(note?.content || "", { slug: uniqueSlug });
    press.routed = true;
    press.listed = true;
    pages.push(press);
  }

  const siteFiles = await buildStaticSiteFiles(pages, {
    title: title || `${username}'s Garden`,
    theme: defaultTheme,
    standardCss,
    themeCss: getThemeCss(defaultTheme),
    resolveThemeCss: getThemeCss,
    mode: "garden",
    inlineCss: false,
    includeSearch: true,
    footerNote: "Exported from Standard Garden",
  });

  const zipEntries = {};
  for (const [relPath, fileContent] of siteFiles.entries()) {
    zipEntries[relPath] = strToU8(fileContent);
  }
  return zipSync(zipEntries, { level: 6 });
}
