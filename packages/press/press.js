/**
 * @stnd/press — Markdown → Beautiful HTML
 *
 * A focused markdown rendering engine with classical typography.
 * Built on markdown-it, enhanced with a typography plugin pipeline.
 *
 * Designed for Cloudflare Workers / edge environments.
 *
 * @example
 *   import { Press } from "@stnd/press";
 *   const press = new Press(markdownBody);
 *   await press.parse();
 *   console.log(press.html);
 *
 * @example With pre-parsed frontmatter (from Astro content collections):
 *   const press = new Press(entry.body, { frontmatter: entry.data });
 *   await press.parse();
 */

import MarkdownIt from "markdown-it";
import markdown_it_obsidian_callouts from "markdown-it-obsidian-callouts";
import markdownItFootnote from "markdown-it-footnote";
import markdownItAnchor from "markdown-it-anchor";
import Prism from "prismjs";
import { parse as parseYAML } from "yaml";
import { parseHTML } from "linkedom";
import Log from "@stnd/log";
import { cfImage, cfImageSrcset, slugify } from "@stnd/utils";
import {
  transformImages as _transformImages,
  enhanceImages as _enhanceImages,
  extractImages as _extractImages,
  extractHeadings as _extractHeadings,
  extractElements as _extractElements,
  removeElements as _removeElements,
  partition as _partition,
} from "@stnd/dom";

// Re-export lightweight helpers for convenience.
// For bundle-conscious consumers, import from "@stnd/press/helpers" directly.
export {
  parseFrontmatter,
  extractTitleFromContent,
  createPreview,
  getReadingTime,
  applyFrontmatterEnrichment,
  extractCssVariables,
  generateOgImageUrl,
  shouldShowIndex,
  deriveSlug,
} from "./helpers.js";

import {
  parseFrontmatter,
  extractTitleFromContent,
  createPreview,
  getReadingTime,
  applyFrontmatterEnrichment,
  deriveSlug,
} from "./helpers.js";

const log = Log({ scope: "Press" });

// ─── Prism Language Support ──────────────────────────────────────
// Default languages. Consumers can import additional prismjs/components
// before creating a Press instance to add more languages.

/*
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-yaml.js";
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-markdown.js";
import "prismjs/components/prism-javascript.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-css.js";
*/

// ─── Typography (lazy-initialized) ──────────────────────────────

let typographyInitialized = false;
import { findUnprocessedPatterns as typoFindUnprocessed } from "./typography/syntax.js";
let typoPre, typoPost, typoRules, typoMdPlugins, typoNormalizeLocale;

function ensureTypography() {
  if (typographyInitialized) return;
  typographyInitialized = true;

  // These are synchronous imports (already in the bundle), but we defer
  // the initialization call so it only happens when Press is actually used.
  const typo = require_typography();
  typo.initializeTypographyPlugins();
}

/** Inline require so the module body doesn't execute on import */
function require_typography() {
  // Dynamic import isn't needed — these are local files already bundled.
  // We just defer the side-effectful init call.
  const mod = _typoModule();
  typoPre = mod.runPreProcessing;
  typoPost = mod.runPostProcessing;
  typoRules = mod.getRulesForLocale;
  typoMdPlugins = mod.getMarkdownItPlugins;
  typoNormalizeLocale = mod.normalizeLocale;
  return mod;
}

// We use a real import but store it. The plugins only register when
// initializeTypographyPlugins() is called (which we defer).
import * as _typoModuleRef from "./typography/index.js";
function _typoModule() {
  return _typoModuleRef;
}

// Re-export for consumers who need direct typography access
export { initializeTypographyPlugins } from "./typography/index.js";

// ─── Sanitization (opt-in, lazy-loaded) ──────────────────────────

const SANITIZE_CONFIG = {
  ALLOWED_TAGS: [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "p",
    "div",
    "span",
    "br",
    "hr",
    "blockquote",
    "ul",
    "ol",
    "li",
    "dl",
    "dt",
    "dd",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "strike",
    "code",
    "pre",
    "kbd",
    "sub",
    "sup",
    "mark",
    "small",
    "time",
    "a",
    "img",
    "figure",
    "figcaption",
    "video",
    "source",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "details",
    "summary",
    "section",
    "aside",
    "nav",
    "svg",
    "path",
    "circle",
    "line",
    "rect",
    "polygon",
    "polyline",
    "ellipse",
    "g",
  ],
  ALLOWED_ATTR: [
    "stnd-preserve",
    "href",
    "src",
    "alt",
    "title",
    "class",
    "id",
    "width",
    "height",
    "target",
    "rel",
    "style",
    "colspan",
    "rowspan",
    "start",
    "reversed",
    "open",
    "datetime",
    "data-tag",
    "data-callout",
    "data-callout-fold",
    "data-callout-title",
    "data-callout-icon",
    "data-callout-color",
    "data-feed-type",
    "data-feed-query",
    "data-note-download",
    "data-slug",
    "data-astro-prefetch",
    "xmlns",
    "viewBox",
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "d",
    "cx",
    "cy",
    "r",
    "x",
    "y",
    "x1",
    "y1",
    "x2",
    "y2",
    "points",
    "controls",
    "autoplay",
    "muted",
    "loop",
    "playsinline",
    "poster",
    "type",
  ],
  ALLOW_DATA_ATTR: false,
  ADD_ATTR: ["target"],
  ALLOWED_URI_REGEXP:
    /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
};

let _domPurifyInstance;

async function getDOMPurify() {
  if (_domPurifyInstance) return _domPurifyInstance;

  try {
    const { window } = parseHTML("<html><body></body></html>");
    const createDOMPurify = (await import("dompurify")).default;
    _domPurifyInstance = createDOMPurify(window);
  } catch (e) {
    log.warn("DOMPurify unavailable, sanitization disabled", e);
    _domPurifyInstance = { sanitize: (html) => html };
  }

  return _domPurifyInstance;
}

// ─── Markdown-it Parser ──────────────────────────────────────────

const DEFAULT_OPTIONS = {
  // No default locale here on purpose — leaving it undefined lets the
  // frontmatter `lang:` and then the app config have their say in parse().
  locale: null,
  html: true,
  breaks: true,
  linkify: true,
  typographer: false,
  sanitize: false, // Opt-in. Astro/frameworks handle this. Enable for user-generated content.
  renderHtmlAsRaw: false,
  checkSyntax: true,
  plugins: null, // Additional press plugins (from index.module.js). Pass explicitly.
  frontmatter: null, // Pre-parsed frontmatter. Skips re-parsing from content.
  filepath: null, // Source file path. Enables lazy slug derivation via press.slug.
  validLinks: null, // Map of slug -> url for resolving wikilinks
  privateLinks: null, // Set of private slugs for wikilinks (renders as plain text)
  slug: null, // Override slug derivation (e.g. vault-resolved slug)
  id: null, // Identifier (e.g. vault entry id)
};

function escapeHtml(str) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return str.replace(/[&<>"']/g, (m) => map[m]);
}

/** Parser cache — avoids recreating markdown-it for identical configs */
const PARSER_CACHE = new Map();

function createParser(options = {}) {
  const parser = MarkdownIt({
    html: options.html ?? true,
    breaks: options.breaks ?? true,
    linkify: options.linkify ?? true,
    typographer: options.typographer ?? false,
    quotes: "\"\"''",
    highlight(str, lang) {
      if (lang && Prism.languages[lang]) {
        try {
          return `<pre class="language-${lang}"><code class="language-${lang}">${Prism.highlight(str, Prism.languages[lang], lang)}</code></pre>`;
        } catch (_) {
          /* fall through */
        }
      }
      const langClass = lang ? `language-${lang}` : "language-text";
      return `<pre class="${langClass}"><code class="${langClass}">${escapeHtml(str)}</code></pre>`;
    },
  })
    .use(markdown_it_obsidian_callouts)
    .disable("code")
    .use(markdownItFootnote)
    .use(markdownItAnchor, {
      slugify,
      permalink: false,
      level: [1, 2, 3, 4, 5, 6],
    });

  // Raw HTML code blocks: ```html blocks render as raw HTML when enabled
  if (options.renderHtmlAsRaw) {
    const defaultFence =
      parser.renderer.rules.fence ||
      function (tokens, idx, opts, env, self) {
        return self.renderToken(tokens, idx, opts);
      };
    parser.renderer.rules.fence = function (tokens, idx, opts, env, self) {
      const token = tokens[idx];
      if (token.info.trim().toLowerCase() === "html") return token.content;
      return defaultFence(tokens, idx, opts, env, self);
    };
  }

  // Footnote block styling
  parser.renderer.rules.footnote_block_open = () =>
    '<section class="footnotes">\n<ol class="footnotes-list">\n';

  // Register typography markdown-it plugins (tags, wikilinks, etc.)
  ensureTypography();
  const mdPlugins = typoMdPlugins();
  mdPlugins.forEach((p) => {
    if (p.fn) parser.use(p.fn);
  });

  return parser;
}

function getCachedParser(options) {
  // Cache key based on the options that affect parser creation
  const key = `${options.html}|${options.breaks}|${options.linkify}|${options.renderHtmlAsRaw}|${options.locale}`;
  if (!PARSER_CACHE.has(key)) {
    PARSER_CACHE.set(key, createParser(options));
  }
  return PARSER_CACHE.get(key);
}

// ─── Press Class ─────────────────────────────────────────────────

/**
 * Press — Markdown rendering model.
 *
 * Wraps content and provides rendering + metadata extraction.
 *
 * @param {string} content - Raw markdown (with or without frontmatter)
 * @param {object} [options] - Configuration
 * @param {string} [options.locale] - Locale for typography rules. The note's
 *   own `lang:` frontmatter takes precedence; falls back to app config, then "en".
 * @param {boolean} [options.sanitize=false] - Enable DOMPurify sanitization
 * @param {boolean} [options.renderHtmlAsRaw=false] - Render ```html blocks as raw HTML
 * @param {object} [options.frontmatter] - Pre-parsed frontmatter (skip re-parsing)
 * @param {Array} [options.plugins] - Module press plugins from index.module.js
 */
export class Press {
  constructor(content, options = {}) {
    this.content = content || "";
    this.options = { ...DEFAULT_OPTIONS, ...options };

    // Internal state
    this._html = null;
    this._css = null;
    this._frontmatter = options.frontmatter || null;
    this._title = null;
    this._slug = null; // null = not computed, undefined = root page
    this._slugComputed = false;
    this._readingTime = null;
    this._wordCount = null;
    this._head = "";
    this._body = undefined; // undefined = not computed
  }

  // ─── Computed Properties ─────────────────────────────────────

  get frontmatter() {
    if (!this._frontmatter) {
      const { frontmatter } = parseFrontmatter(this.content);
      this._frontmatter = frontmatter;
    }
    return this._frontmatter;
  }

  get id() {
    return this.options.id || this.slug;
  }

  get slug() {
    if (!this._slugComputed) {
      this._slug = this.options.slug ?? deriveSlug(this.options.filepath, this.frontmatter);
      this._slugComputed = true;
    }
    return this._slug;
  }

  get url() {
    return `/${this.slug}`;
  }

  get body() {
    if (this._body === undefined) {
      const { body } = parseFrontmatter(this.content);
      this._body = body;
    }
    return this._body;
  }

  get filepath() {
    return this.options.filepath || null;
  }

  get title() {
    if (!this._title) {
      this._title =
        this.frontmatter.title ||
        extractTitleFromContent(this.content) ||
        "Untitled";
    }
    return this._title;
  }

  get readingTime() {
    if (this._readingTime === null) {
      this._readingTime = getReadingTime(this.content);
    }
    return this._readingTime;
  }

  get wordCount() {
    if (this._wordCount === null) {
      this._wordCount = this.content
        .replace(/^---[\s\S]*?---/, "")
        .split(/\s+/g).length;
    }
    return this._wordCount;
  }

  get excerpt() {
    // Return cached excerpt if parse() populated it; otherwise compute lazily.
    if (this._excerpt !== undefined) return this._excerpt;
    try {
      // `createPreview` is a backward-compatible helper exported from helpers.js
      // (it delegates to the newer excerpt implementation there). Use it to
      // compute the plain-text excerpt when needed.
      if (typeof createPreview === "function") {
        this._excerpt = createPreview(this.content);
      } else {
        // Fallback: simple first-paragraph trim
        const text = String(this.content || "")
          .replace(/^---[\s\S]*?---/, "")
          .trim();
        const m = text.match(/\n\s*\n/);
        const first = m ? text.substring(0, m.index) : text;
        this._excerpt = first
          .replace(/\s+/g, " ")
          .trim()
          .split(" ")
          .slice(0, 100)
          .join(" ");
      }
    } catch (err) {
      this._excerpt = "";
    }
    return this._excerpt;
  }

  get preview() {
    return this.excerpt;
  }

  get html() {
    return this._html || "";
  }

  get css() {
    return this._css || "";
  }

  get head() {
    return this._head || "";
  }

  get isProcessed() {
    return this._html !== null;
  }

  /**
   * Replace the rendered HTML. Use after external transformations
   * (e.g. vault.processImages) that return a new HTML string.
   * @param {string} html - New HTML content
   * @returns {Press} this (chainable)
   */
  setHtml(html) {
    this._html = html;
    return this;
  }

  // ─── Utilities ───────────────────────────────────────────────

  /**
   * Transform all <img /> src attributes in the rendered HTML using a callback.
   * @deprecated Use `transformImages` from `@stnd/dom` directly.
   * @param {(src: string) => string} fn - Receives the original src, returns the new src.
   * @returns {Press} this (chainable)
   */
  transformImages(fn) {
    if (!this.isProcessed) return this;
    this._html = _transformImages(this._html, fn);
    return this;
  }

  /**
   * Enhance all <img /> elements — callback returns { src?, srcset?, sizes? }.
   * @deprecated Use `enhanceImages` from `@stnd/dom` directly.
   * @param {(src: string) => { src?: string, srcset?: string, sizes?: string }} fn
   * @returns {Press} this (chainable)
   */
  enhanceImages(fn) {
    if (!this.isProcessed) return this;
    this._html = _enhanceImages(this._html, fn);
    return this;
  }

  /**
   * Extract all <img /> tags from the rendered HTML.
   * @deprecated Use `extractImages` from `@stnd/dom` directly.
   * @returns {Array<{src: string, alt: string}>} Array of extracted images.
   */
  extractImages() {
    if (!this.isProcessed) return [];
    const { images, html } = _extractImages(this._html);
    this._html = html;
    return images;
  }

  /**
   * Extract heading elements from the rendered HTML.
   * @deprecated Use `extractHeadings` from `@stnd/dom` directly.
   * @param {number|number[]} [level] - Heading level(s) to extract (1-6).
   * @returns {Array<{level: number, text: string, id: string}>} Extracted headings.
   */
  extractHeadings(level) {
    if (!this.isProcessed) return [];
    const { headings, html } = _extractHeadings(this._html, level);
    this._html = html;
    return headings;
  }

  /**
   * Extract all elements matching a tag name from the rendered HTML.
   * @deprecated Use `extractElements` from `@stnd/dom` directly.
   * @param {string} tag - HTML tag name (e.g. "ul", "table", "blockquote")
   * @returns {string[]} Array of outerHTML strings for each extracted element.
   */
  extractElements(tag) {
    if (!this.isProcessed) return [];
    const { extracted, html } = _extractElements(this._html, tag);
    this._html = html;
    return extracted;
  }

  /**
   * Remove all elements matching tag names or simple patterns from the rendered HTML.
   * @deprecated Use `removeElements` from `@stnd/dom` directly.
   * @param {string} pattern - Comma-separated tags with optional attribute selectors
   * @returns {Press} this (chainable)
   */
  removeElements(pattern) {
    if (!this.isProcessed) return this;
    this._html = _removeElements(this._html, pattern);
    return this;
  }

  /**
   * Split the rendered HTML at the first occurrence of an element containing
   * the given tag. Non-mutating.
   * @deprecated Use `partition` from `@stnd/dom` directly.
   * @param {string} tag - HTML tag to split at (e.g. "img", "table")
   * @returns {{ before: string, after: string }}
   */
  partition(tag) {
    if (!this.isProcessed) return { before: this._html, after: "" };
    return _partition(this._html, tag);
  }

  // ─── Rendering Pipeline ──────────────────────────────────────

  /**
   * Parse and render content → HTML.
   *
   * Pipeline:
   *   1. Pre-processing (typography: ::syntax, obsidian comments)
   *   2. Module press plugins (::patterns from index.module.js)
   *   3. Markdown-it rendering
   *   4. Post-processing (typography: punctuation, quotes, fractions, arrows, spacing, orphans)
   *   5. Sanitization (opt-in)
   */
  async parse() {
    if (this.isProcessed) return this;

    ensureTypography();

    let pressAppConfig;
    try {
      const { default: stndConfig } = await import("virtual:stnd/config");
      pressAppConfig = stndConfig?.press;
    } catch {}

    // Locale resolution, most specific first. A note declaring `lang: fr` in
    // its frontmatter wins over anything the caller or the app config says —
    // a garden holds notes in several languages and only the note itself
    // knows which one it is written in.
    const locale = typoNormalizeLocale(
      this.frontmatter?.lang ||
        this.frontmatter?.locale ||
        this.options.locale ||
        pressAppConfig?.locale ||
        "en",
    );
    const plugins = this.options.plugins || [];

    // Extract body (without frontmatter)
    let { body } = parseFrontmatter(this.content);

    // Strip ::excerpt marker before processing
    body = body.replace(/^[ \t>]*::\s*excerpt\s*$/gm, "");

    // Ensure frontmatter is populated
    const fm = this.frontmatter;

    const env = { injectedCSS: "" };

    // Preservation system for internal compiled HTML (forms, feeds, videos, etc.)
    const preserves = new Map();
    let preserveCount = 0;
    const preserve = (html, block = false) => {
      const id = ++preserveCount;
      preserves.set(String(id), html);
      return block
        ? `<div stnd-preserve="${id}"></div>`
        : `<span stnd-preserve="${id}"></span>`;
    };

    // ── STAGE 1: Typography pre-processing ──────────────────
    let processed = typoPre(body, {
      locale,
      frontmatter: fm,
      checkSyntax: false, // Defer until after plugins
      preserve,
    });

    // ── STAGE 2: Module press plugins ────────────
    // External plugins from index.module.js can still be passed via options.
    const allPlugins = (plugins || []).filter((p) => !!p.press);

    for (const plugin of allPlugins) {
      const press = plugin.press;

      // Check if plugin should activate
      const shouldActivate =
        typeof press.match === "function"
          ? press.match({ frontmatter: fm, content: processed })
          : true;

      if (!shouldActivate) continue;

      // Collect injected CSS
      if (press.injectCSS) {
        env.injectedCSS += press.injectCSS + "\n";
      }

      // Collect head entries
      if (Array.isArray(plugin.head)) {
        for (const entry of plugin.head) {
          if (typeof entry === "object" && entry.inline) {
            this._head += entry.inline + "\n";
          }
        }
      }

      // Apply regex-based transformations
      if (press.match && typeof press.match !== "function" && press.render) {
        processed = processed.replace(press.match, (...args) => {
          const content = typeof args[1] === "string" ? args[1] : args[0];
          return press.render(content);
        });
      }
    }

    // ── STAGE 2.5: Warn about unprocessed ::patterns ────────
    if (this.options.checkSyntax !== false) {
      const unprocessed = typoFindUnprocessed(processed);
      for (const pattern of unprocessed) {
        log.warn(`Unprocessed pattern: ::${pattern}`);
      }
    }

    // ── STAGE 3: Markdown rendering ─────────────────────────
    const parser = getCachedParser(this.options);
    let html = parser.render(processed, {
      locale: locale,
      frontmatter: fm,
      validLinks: this.options.validLinks,
      privateLinks: this.options.privateLinks,
    });

    // ── STAGE 3.1: Math block cleanup ───────────────────────
    // If breaks: true is enabled, the markdown parser injects <br> tags
    // inside $$ blocks, which breaks KaTeX auto-render. We surgically
    // remove them from the generated HTML.
    html = html.replace(
      /<p>\s*\$\$([\s\S]*?)\$\$\s*<\/p>/g,
      (match, content) => {
        return `<p>$$${content.replace(/<br\s*\/?>/gi, " ")}$$</p>`;
      },
    );

    // ── STAGE 4: Typography post-processing ─────────────────
    const rules = typoRules(locale);
    html = typoPost(html, { locale, frontmatter: fm, rules, grafts: this.options.grafts });

    // ── STAGE 5: Sanitization (opt-in) ──────────────────────
    if (this.options.sanitize) {
      try {
        const DOMPurify = await getDOMPurify();
        html = DOMPurify.sanitize(html, SANITIZE_CONFIG);
      } catch (error) {
        log.warn("Sanitization failed, returning unsanitized HTML", error);
      }
    }

    // Restore preserved HTML blocks
    if (preserves.size > 0) {
      html = html.replace(
        /<(div|span)\s+stnd-preserve=["']?(\d+)["']?\s*(?:><\/\1>|\/>)/gi,
        (match, tag, id) => {
          return preserves.get(id) || "";
        },
      );
    }

    // ── Finalize ────────────────────────────────────────────
    this._html = html;
    this._css = env.injectedCSS || undefined;

    // Enrich frontmatter with computed metadata
    const enriched = applyFrontmatterEnrichment({
      frontmatter: fm,
      content: this.content,
      locale,
    });
    Object.assign(this._frontmatter, enriched);

    // ── Image pipeline (from app config) ─────────────────────
    // Two orthogonal layers, both driven by config.press.images:
    //   A · Resolution — where do the bytes live? Declaring both `from`
    //       and `to` switches on "local-assets" (copy referenced files to a
    //       served path); declaring neither is passthrough (the src is
    //       already a final URL, e.g. /cdn/… from R2 or a remote URL).
    //   B · Delivery — `cfImage` wraps the resolved URL for Cloudflare
    //       resizing. Its presence switches it on.
    // The presence of the data IS the mode — no separate selector.
    const images = pressAppConfig?.images ?? {};
    const hasFrom = images.from != null;
    const hasTo = images.to != null;

    // Layer A — Resolution
    if (hasFrom !== hasTo) {
      // Half-declared config is ambiguous — fail fast with a guided link.
      throw new Error(
        `press.images: "${hasFrom ? "from" : "to"}" is set but ` +
          `"${hasFrom ? "to" : "from"}" is missing.\n` +
          `Declare both (local-assets mode) or neither (passthrough).\n` +
          `See: https://stnd.build/manual/5-reference/press-images-incomplete`,
      );
    }
    if (hasFrom && hasTo && import.meta.env?.SSR) {
      // Node-only file copy. The SSR guard lets Vite tree-shake this whole
      // branch (and its node:fs chunk) out of client bundles; the dynamic
      // import keeps it lazy so passthrough/edge apps never load it.
      const { resolveLocalAssets } = await import("./images-local.js");
      this._html = await resolveLocalAssets(this._html, images.from, images.to);
    }

    // Layer B — Delivery (cfImage), once, on the already-resolved URLs.
    // cfImage wants a single `width` for the src; cfImageSrcset wants the
    // `widths` array. Split them so the no-srcset `src` fallback stays
    // well-formed (passing `widths` to cfImage leaks it into the URL).
    if (images.cfImage && !import.meta.env.DEV) {
      // `sizes` is what the browser trusts to pick a candidate, and it is
      // trusted *before* layout — so an over-promise is paid in bytes on
      // every single image. "100vw" claims each one fills the window, which
      // is wrong anywhere the content column is capped. An app that knows
      // its own column should say so; the default stays what it was.
      const { widths, sizes = "100vw", ...cfOpts } = images.cfImage;
      const srcWidth =
        cfOpts.width ??
        (Array.isArray(widths) && widths.length
          ? Math.max(...widths)
          : undefined);
      this.enhanceImages((src) => ({
        src: cfImage(src, { ...cfOpts, width: srcWidth }),
        srcset: cfImageSrcset(src, { ...cfOpts, widths }),
        sizes,
      }));
    }

    return this;
  }

  /**
   * Legacy render method for chaining compatibility.
   */
  async render() {
    await this.parse();
    return {
      html: this.html,
      frontmatter: this.frontmatter,
      css: this.css,
      head: this.head,
    };
  }

  // ─── Static Utilities ────────────────────────────────────────

  /**
   * Create Press instances from an import.meta.glob result.
   *
   * Expects the glob to use `{ query: "?raw", import: "default", eager: true }`
   * so that each entry is a raw markdown string keyed by file path.
   *
   * @param {Record<string, string>} globResult - The import.meta.glob result
   * @param {object} [options] - Shared options forwarded to each Press instance
   * @returns {Press[]} Array of Press instances with filepath set
   *
   * @example
   *   const glob = import.meta.glob("./content/**\/*.md", {
   *     query: "?raw", import: "default", eager: true,
   *   });
   *   const pages = Press.fromGlob(glob);
   *   // pages[0].slug, pages[0].title, pages[0].frontmatter — all available
   */
  static fromGlob(globResult, options = {}) {
    return Object.entries(globResult).map(([filepath, entry]) => {
      let raw;

      if (typeof entry === "string") {
        // import.meta.glob with { query: "?raw", import: "default" }
        raw = entry;
      } else if (entry && typeof entry === "object") {
        // Module object (e.g. Astro's .md import without ?raw)
        if (typeof entry.rawContent === "function") {
          raw = entry.rawContent();
        } else if (typeof entry.default === "string") {
          raw = entry.default;
        }
      }

      if (typeof raw !== "string") {
        throw new Error(
          `Press.fromGlob: could not extract content from "${filepath}". ` +
            `Use { query: "?raw", import: "default", eager: true } in your glob.`,
        );
      }

      return new Press(raw, { ...options, filepath });
    });
  }

  static extractTitle = extractTitleFromContent;
  static getReadingTime = getReadingTime;
  static createPreview = createPreview;

  static applyFrontmatterEnrichment = applyFrontmatterEnrichment;
}

// ─── Typography Pipeline (re-exported for direct use) ────────────

export function runPreProcessing(markdown, context = {}) {
  ensureTypography();
  return typoPre(markdown, context);
}

export function runPostProcessing(html, context = {}) {
  ensureTypography();
  return typoPost(html, context);
}

export function getRulesForLocale(locale) {
  ensureTypography();
  return typoRules(locale);
}
