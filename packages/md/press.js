/**
 * @stnd/astro Press Engine
 *
 * A unified markdown rendering engine for Standard Garden.
 * Supports:
 * - markdown-it with custom plugins (Callouts, Footnotes)
 * - PrismJS syntax highlighting
 * - Standard Garden Plugins (custom logic extensions)
 * - Sanitization with DOMPurify
 * - Content analysis (extract title, preview, etc)
 */

import MarkdownIt from "markdown-it";
import markdown_it_obsidian_callouts from "markdown-it-obsidian-callouts";
import markdownItFootnote from "markdown-it-footnote";
import Prism from "prismjs";
import { parse as parseYAML } from "yaml";
import { parseHTML } from "linkedom";

// Optional: Prism components (these might need to be imported by the consumer
// to avoid bundling everything if they don't want to, but we provide defaults)
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-yaml.js";
import "prismjs/components/prism-json.js";
import "prismjs/components/prism-markdown.js";
import "prismjs/components/prism-javascript.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-css.js";

import {
    initializeTypographyPlugins,
    runPreProcessing,
    runPostProcessing,
    getRulesForLocale,
    extractTitleFromContent,
    createPreview,
    getReadingTime,
    applyFrontmatterEnrichment,
    extractHeadings
} from "./utils.js";

import { getMarkdownItPlugins } from "./typography/index.js";

// Core plugin logic inlined/removed

// Re-export all utilities
export * from "./utils.js";

// Lazy-load DOMPurify for XSS protection
let domPurifyPromise;
async function getDOMPurify() {
    if (!domPurifyPromise) {
        // Server-side (Node/Cloudflare) needs a Window object
        if (typeof window === "undefined") {
            try {
                const { window } = parseHTML("<html><body></body></html>");
                const createDOMPurify = (await import("dompurify")).default;
                domPurifyPromise = createDOMPurify(window);
            } catch (e) {
                console.error("[Press] Failed to initialize DOMPurify with linkedom", e);
                // Fallback to basic passthrough if everything fails
                return { sanitize: (html) => html };
            }
        } else {
            // Browser-side
            const createDOMPurify = (await import("dompurify")).default;
            domPurifyPromise = createDOMPurify(window);
        }
    }
    return domPurifyPromise;
}

const SANITIZE_CONFIG = {
    ALLOWED_TAGS: [
        "h1", "h2", "h3", "h4", "h5", "h6",
        "p", "div", "span", "br", "hr",
        "blockquote", "ul", "ol", "li", "dl", "dt", "dd",
        "b", "strong", "i", "em", "u", "s", "strike",
        "code", "pre", "kbd", "sub", "sup", "mark", "small", "time",
        "a", "img", "figure", "figcaption",
        "table", "thead", "tbody", "tfoot", "tr", "th", "td",
        "details", "summary",
        "svg", "path", "circle", "line", "rect", "polygon", "polyline", "ellipse", "g",
    ],
    ALLOWED_ATTR: [
        "href", "src", "alt", "title", "class", "id",
        "width", "height", "target", "rel",
        "colspan", "rowspan", "start", "reversed", "open", "datetime",
        "data-tag", "data-callout", "data-callout-fold", "data-callout-title",
        "data-callout-icon", "data-callout-color",
        "xmlns", "viewBox", "fill", "stroke", "stroke-width",
        "stroke-linecap", "stroke-linejoin", "d",
        "cx", "cy", "r", "x", "y", "x1", "y1", "x2", "y2", "points",
    ],
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: ["target"],
    ALLOWED_URI_REGEXP:
        /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
};

const DEFAULT_CONFIG = {
    lang: "en",
    html: true,
    breaks: true,
    linkify: true,
    typographer: false,
    sanitize: true,
};

function createParser(options = {}) {
    const config = { ...DEFAULT_CONFIG, ...options };

    const parser = MarkdownIt({
        html: config.html,
        breaks: config.breaks,
        linkify: config.linkify,
        typographer: config.typographer,
        quotes: "\"\"''",
        highlight: function (str, lang) {
            if (lang && Prism.languages[lang]) {
                try {
                    return `<pre class="language-${lang}"><code class="language-${lang}">${Prism.highlight(str, Prism.languages[lang], lang)}</code></pre>`;
                } catch (__) { }
            }
            return `<pre class="language-text"><code>${escapeHtml(str)}</code></pre>`;
        },
    })
        .use(markdown_it_obsidian_callouts)
        .use(markdownItFootnote);

    // Register Typography Plugins (Tags, etc.)
    const typoPlugins = getMarkdownItPlugins();
    typoPlugins.forEach((plugin) => {
        if (plugin.fn) {
            parser.use(plugin.fn);
        }
    });

    parser.renderer.rules.footnote_block_open = () =>
        '<section class="footnotes">\n' + '<ol class="footnotes-list">\n';

    return parser;
}

// Simple escapeHtml utility to avoid 'this' context issues in markdown-it options
function escapeHtml(str) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return str.replace(/[&<>"']/g, (m) => map[m]);
}


export function parseFrontmatter(content) {
    let body = content;
    const frontmatter = {};

    const frontmatterRegex = /^---\n([\s\S]*?)\n---\n/;
    const match = typeof content === "string" ? content.match(frontmatterRegex) : null;

    if (match) {
        const frontmatterText = match[1];
        try {
            const parsed = parseYAML(frontmatterText);
            if (parsed && typeof parsed === "object") {
                Object.assign(frontmatter, parsed);
            }
        } catch (error) {
            console.warn("Failed to parse YAML frontmatter:", error.message);
        }
        body = content.replace(match[0], "").trim();
    }

    return { body, frontmatter };
}


/**
 * Press Engine Class
 */
const PARSER_CACHE = new Map();

function getCachedParser(config) {
    const key = JSON.stringify(config);
    if (!PARSER_CACHE.has(key)) {
        PARSER_CACHE.set(key, createParser(config));
    }
    return PARSER_CACHE.get(key);
}

/**
 * Press Model
 * Wraps content and provides rendering and metadata extraction.
 */
export class Press {
    constructor(content, options = {}) {
        this.content = content || "";
        this.options = { ...DEFAULT_CONFIG, ...options };

        // Internal state
        this._html = null;
        this._css = null;
        this._frontmatter = null;
        this._title = null;
        this._readingTime = null;
        this._wordCount = null;
        this._head = "";
    }

    // --- Computed Properties ---

    get frontmatter() {
        if (!this._frontmatter) {
            const { frontmatter } = parseFrontmatter(this.content);
            this._frontmatter = frontmatter;
        }
        return this._frontmatter;
    }

    get title() {
        if (!this._title) {
            this._title = this.frontmatter.title || extractTitleFromContent(this.content) || "Untitled";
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
            this._wordCount = this.content.replace(/^---[\s\S]*?---/, "").split(/\s+/g).length;
        }
        return this._wordCount;
    }


    get preview() {
        return createPreview(this.content);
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

    // --- Actions ---

    /**
     * Parse and render the content.
     * Populates html, css, and enriched frontmatter.
     */
    async process() {
        if (this.isProcessed) return this;

        const { locale = this.options.lang || "en", visitor, plugins = [], validLinks = new Map() } = this.options;
        const { body } = parseFrontmatter(this.content);

        // Ensure frontmatter is loaded
        const _ = this.frontmatter;

        const env = { locale, lang: locale, validLinks, visitor, injectedCSS: "" };
        const context = { locale, lang: locale, frontmatter: this.frontmatter };

        // STAGE 1: Pre-processing
        let preprocessed = body;
        preprocessed = runPreProcessing(preprocessed, { locale: context.locale, frontmatter: context.frontmatter });

        // Apply spores
        // Filter and execute plugins that have 'press' capability and pass restrictions
        const pressPlugins = (plugins || []).filter(plugin => {
            // 1. Check permissions (inlined isPluginAllowed)
            if (plugin.restrictions) {
                const tier = visitor?.tier || "anonymous";
                const role = visitor?.role;
                if (plugin.restrictions.tiers?.length > 0 && !plugin.restrictions.tiers.includes(tier)) return false;
                if (plugin.restrictions.roles?.length > 0 && (!role || !plugin.restrictions.roles.includes(role))) return false;
            }
            // 2. Check capability
            return !!plugin.press;
        });

        pressPlugins.forEach((plugin) => {
            if (plugin.press) {
                const shouldActivate = typeof plugin.press.match === "function"
                    ? plugin.press.match({ frontmatter: context.frontmatter, content: preprocessed })
                    : true;

                if (shouldActivate) {
                    if (plugin.press.injectCSS) env.injectedCSS += plugin.press.injectCSS + "\n";

                    // Aggregate head extensions from plugin
                    if (Array.isArray(plugin.head)) {
                        plugin.head.forEach(entry => {
                            if (typeof entry === 'object' && entry.inline) {
                                this._head += entry.inline + "\n";
                            }
                        });
                    }

                    if (plugin.press.match && typeof plugin.press.match !== "function" && plugin.press.render) {
                        preprocessed = preprocessed.replace(plugin.press.match, (...args) => {
                            const content = typeof args[1] === "string" ? args[1] : args[0];
                            return plugin.press.render(content);
                        });
                    }
                }
            }
        });

        // STAGE 2: Markdown rendering
        const parser = getCachedParser({ ...this.options, lang: locale });
        const renderEnv = { locale, lang: locale, frontmatter: context.frontmatter, validLinks };
        let html = parser.render(preprocessed, renderEnv);

        // STAGE 3: Post-processing
        const rules = getRulesForLocale(context.locale);
        html = runPostProcessing(html, { locale: context.locale, frontmatter: context.frontmatter, rules });

        // STAGE 4: Sanitization
        if (this.options.sanitize && typeof process !== 'undefined' && process.env?.NODE_ENV !== "test") {
            try {
                const DOMPurify = await getDOMPurify();
                if (DOMPurify && typeof DOMPurify.sanitize === "function") {
                    html = DOMPurify.sanitize(html, SANITIZE_CONFIG);
                }
            } catch (error) {
                console.warn("[Press] DOMPurify unavailable", error);
            }
        }

        this._html = html;
        this._css = env.injectedCSS || undefined;

        // Enrich frontmatter internally so getters reflect it if needed
        const enriched = applyFrontmatterEnrichment({
            frontmatter: this.frontmatter,
            content: this.content,
            locale: locale,
            visitor: visitor
        });
        Object.assign(this._frontmatter, enriched);

        return this;
    }

    /**
     * Legacy render method for compatibility/chaining
     */
    async render() {
        await this.process();
        return {
            html: this.html,
            frontmatter: this.frontmatter,
            css: this.css,
            head: this.head
        };
    }

    // --- Static Utilities (Proxying for convenience) ---

    static extractTitle = extractTitleFromContent;
    static getReadingTime = getReadingTime;
    static createPreview = createPreview;
    static extractHeadings = extractHeadings;
    static applyFrontmatterEnrichment = applyFrontmatterEnrichment;
}

/**
 * StandardPress - Functional Wrapper (Deprecated - use Press class)
 */
export async function StandardPress(content, options = {}) {
    const press = new Press(content, options);
    return press.render();
}
