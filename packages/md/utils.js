/**
 * Standard Press - Markdown Utilities
 * 
 * Helper functions for content analysis and extraction.
 */


/**
 * Extract Title from Content (Robust)
 */
export function extractTitleFromContent(content) {
    if (!content || typeof content !== "string") return null;

    let text = content;
    if (text.charCodeAt(0) === 0xfeff) {
        text = text.slice(1);
    }

    const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line);

    let inFrontmatter = false;
    const contentLines = [];

    for (const line of lines) {
        if (line === "---") {
            inFrontmatter = !inFrontmatter;
            continue;
        }

        if (inFrontmatter) {
            if (line.startsWith("title:")) {
                return line
                    .substring(6)
                    .replace(/^['"]|['"]$/g, "")
                    .trim();
            }
        } else {
            contentLines.push(line);
        }
    }

    for (const line of contentLines) {
        if (line.startsWith("#")) {
            return line
                .replace(/^#+\s*/, "")
                .trim()
                .substring(0, 80);
        }
    }

    for (const line of contentLines) {
        if (!line.match(/^[-*_]{3,}$/)) {
            return line.substring(0, 80);
        }
    }

    return null;
}

/**
 * Create Standard Preview
 */
export function createPreview(content, options = {}) {
    if (!content) return "";

    const config = {
        length: 100,
        ellipsis: "...",
        ...options,
    };

    let text = String(content);
    text = text.replace(/^---[\s\S]*?---/, "");
    text = text.replace(/^::[a-zA-Z][\w-]*[^\n]*\n[\s\S]*?^::end/gm, "");
    text = text.replace(/^::[a-zA-Z][\w-]*.*$/gm, "");

    const excerptIndex = text.search(/^::excerpt\s*$/m);
    if (excerptIndex !== -1) {
        text = text.substring(0, excerptIndex).trim();
    } else {
        const paragraphs = text.split(/\n\s*\n/);
        text = paragraphs[0] || text;
    }

    text = text
        .replace(/```[\s\S]*?```/g, "")
        .replace(/!\[.*?\]\(.*?\)|<img[^>]*>/g, "")
        .replace(/^#+\s+/gm, "")
        .replace(/^[-*_]{3,}\s*$/gm, "");

    text = text
        .replace(/\[\[([^\]]*?)\|([^\]]*?)\]\]/g, "$1")
        .replace(/\[\[([^\]]*?)\]\]/g, "$1");

    text = text
        .replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1")
        .replace(/(\*\*|__)(.*?)\1/g, "$2")
        .replace(/(\*|_)(.*?)\1/g, "$2")
        .replace(/(`+)(.*?)\1/g, "$2");

    text = text
        .replace(/^>\s?/gm, "")
        .replace(/^[\*\-\+]\s/gm, "")
        .replace(/^\d+\.\s/gm, "");

    text = text.replace(/<[^>]*>/g, "");
    text = text.replace(/\s+/g, " ").trim();

    const words = text.split(" ");
    if (words.length <= config.length) return text;

    return words.slice(0, config.length).join(" ") + config.ellipsis;
}

/**
 * Reading time estimation
 */
export function getReadingTime(text) {
    if (!text) return "";
    const wordsPerMinute = 225;
    const wordCount = text.split(/\s+/g).length;
    const minutes = Math.floor(wordCount / wordsPerMinute);

    if (minutes <= 1) return "1 min";
    return `${minutes} mins`;
}

/**
 * Enrich frontmatter with computed metadata
 */
export function applyFrontmatterEnrichment({ frontmatter, content, locale, visitor }) {
    const enriched = { ...frontmatter };

    if (!enriched.readingTime) {
        enriched.readingTime = getReadingTime(content);
    }

    if (content) {
        const words = content.replace(/^---[\s\S]*?---/, "").split(/\s+/g).length;
        enriched.wordCount = words;
    }

    if (!enriched.title) {
        enriched.title = extractTitleFromContent(content) || "Untitled";
    }

    if (!enriched.lang) {
        enriched.lang = locale;
    }

    return enriched;
}

/**
 * Extract headings from HTML content
 */
export async function extractHeadings(html) {
    if (!html || typeof html !== 'string') {
        return { headings: [], html };
    }

    try {
        const { parseHTML } = await import("linkedom");
        const { document } = parseHTML(`<html><body>${html}</body></html>`);
        const headingElements = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
        const headings = [];

        headingElements.forEach((element, index) => {
            const level = parseInt(element.tagName.substring(1));
            const text = element.textContent.trim();

            if (!text) return;

            const slug = text
                .toLowerCase()
                .replace(/[^\w\s-]/g, '')
                .replace(/\s+/g, '-')
                .replace(/-+/g, '-')
                .trim();

            let id = element.getAttribute('id') || `heading-${slug}-${index}`;

            if (!element.getAttribute('id')) {
                element.setAttribute('id', id);
            }

            headings.push({ level, text, id, slug });
        });

        return {
            headings,
            html: document.body.innerHTML
        };
    } catch (error) {
        console.error('Error extracting headings:', error);
        return { headings: [], html };
    }
}

/**
 * Check if content should display an index
 */
export function shouldShowIndex(headings) {
    return headings && headings.length > 3;
}

/**
 * CSS Bridge: Converts Frontmatter to CSS Variables
 */
export function extractCssVariables(frontmatter = {}) {
    const cssVars = {};
    if (!frontmatter) return cssVars;

    Object.entries(frontmatter).forEach(([key, value]) => {
        if (key.startsWith('theme_')) {
            const varName = `--${key.slice(6).replace(/_/g, '-')}`;
            cssVars[varName] = String(value);
        }
    });

    return cssVars;
}

/**
 * OpenGraph Image Generation Helper
 */
export function generateOgImageUrl(params) {
    const { title, theme, author, date } = params;
    const config = typeof globalThis !== 'undefined' ? globalThis.__STANDARD_CONFIG__ : null;
    const baseUrl = config?.site?.url || "";

    const safeTitle = title || "Untitled";
    const safeTheme = theme || "garden";

    const urlParams = new URLSearchParams({
        title: safeTitle,
        theme: safeTheme,
    });

    if (author) urlParams.set("author", author);
    if (date) urlParams.set("date", date);

    const prefix = baseUrl || "";
    return `${prefix}/api/og.png?${urlParams.toString()}`;
}

/**
 * Typography Hooks
 */
import {
    initializeTypographyPlugins,
    runPreProcessing as typoPre,
    runPostProcessing as typoPost,
    getRulesForLocale as typoRules
} from "./typography/index.js";

// Auto-initialize typography on load
initializeTypographyPlugins();

export { initializeTypographyPlugins };

export function runPreProcessing(markdown, context = {}) {
    return typoPre(markdown, context);
}

export function runPostProcessing(html, context = {}) {
    return typoPost(html, context);
}

export function getRulesForLocale(locale) {
    return typoRules(locale);
}
