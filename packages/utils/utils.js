/**
 * Content Utilities
 * Ported from src/eleventy/eleventy/filter.js
 */

/**
 * Standard Slugify — canonical implementation for the entire @stnd ecosystem.
 *
 * Input:  "It's --- a   day & night!"
 * Output: "its-a-day-night"
 *
 * Input:  "Manuel d'instruction"
 * Output: "manuel-dinstruction"
 */
export function slugify(str) {
  if (!str) return "";

  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents
    .toLowerCase()
    .replace(/[''']/g, "") // strip apostrophes (d'humain → dhumain)
    .replace(/[^a-z0-9]+/g, "-") // replace non-alphanumeric with dash
    .replace(/^-+|-+$/g, "") // trim leading/trailing dashes
    .replace(/-{2,}/g, "-"); // collapse consecutive dashes
}

/**
 * Parse Obsidian-style wikilinks `[[target]]` / `[[target|display]]` from text.
 *
 * The single source of truth for the wikilink pattern across the framework
 * (Press rendering, the vault loader's link checks, backlinks). The negative
 * lookbehind `(?<!!)` excludes image embeds `![[image.jpg]]`, whose targets are
 * files, not notes — getting this wrong is what flagged every image as a broken
 * link. Note links go through here; image embeds are handled separately.
 *
 * @param {string} text - Markdown/source text to scan.
 * @returns {Array<{raw: string, target: string, display: string, index: number, length: number}>}
 */
export function parseWikilinks(text) {
  if (!text) return [];
  const re = /(?<!!)\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
  const links = [];
  let match;
  while ((match = re.exec(text)) !== null) {
    const target = match[1].trim();
    links.push({
      raw: match[0],
      target,
      display: match[2] ? match[2].trim() : target.split("/").pop() || target,
      index: match.index,
      length: match[0].length,
    });
  }
  return links;
}

/**
 * Check if a string is a valid nano_id format (7 chars, alphanumeric)
 */
export function isNanoId(str) {
  return typeof str === "string" && /^[a-zA-Z0-9]{7,12}$/.test(str);
}

export function generateShortId(length = 6) {
  const alphabet =
    "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
  let id = "";
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);

  for (let i = 0; i < length; i++) {
    id += alphabet[randomValues[i] % alphabet.length];
  }
  return id;
}

/**
 * Generate a permalink from a file ID or stem
 *
 * @param {string} fileIdOrStem - The file ID (e.g., "foo.md") or stem (e.g., "foo")
 * @returns {string} The generated permalink (e.g., "/foo/")
 */
export function generatePermalink(fileIdOrStem) {
  // Remove extension if present
  const slug = fileIdOrStem.replace(/\.mdx?$/, "");

  // Handle index files (content/index.md -> /)
  if (slug === "index" || slug.endsWith("/index")) {
    return "/";
  }

  // Ensure it starts and ends with /
  return `/${slug}/`;
}

// Reading time estimation
export function getReadingTime(text) {
  if (!text) return "";
  const wordsPerMinute = 225;
  const wordCount = text.split(/\s+/g).length;
  const minutes = Math.floor(wordCount / wordsPerMinute);

  if (minutes <= 1) return "1 minute";
  return `${minutes} minutes`;
}

// Enhanced excerpt with multiple options
export function getExcerpt(content, options = {}) {
  if (!content) return "";
  let text = String(content);

  const defaults = {
    maxWords: 50,
    maxChars: null,
    stripHtml: true,
    endWithEllipsis: true,
  };
  const config = { ...defaults, ...options };

  // Strip HTML
  if (config.stripHtml) {
    text = text.replace(/<[^>]*>/g, " ");
  }

  // Clean whitespace
  text = text.replace(/\s+/g, " ").trim();

  // Max Chars
  if (config.maxChars && text.length > config.maxChars) {
    text = text.substring(0, config.maxChars);
    if (config.endWithEllipsis) text += "…";
    return text;
  }

  // Max Words
  if (config.maxWords) {
    const words = text.split(/\s+/);
    if (words.length > config.maxWords) {
      text = words.slice(0, config.maxWords).join(" ");
      if (config.endWithEllipsis) text += "…";
    }
  }

  return text;
}

// Date formatting utilities
export function formatDate(date, format = "html") {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return "";

  if (format === "iso") return d.toISOString();
  if (format === "html") return d.toISOString().split("T")[0];
  if (format === "dot") {
    const year = String(d.getFullYear()).slice(-2);
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}.${month}.${day}`;
  }
  return d.toLocaleDateString();
}

/**
 * Escape the five reserved XML characters. Use for any text/attribute
 * value interpolated into hand-built XML (RSS/Atom feeds, sitemaps).
 */
export function escapeXml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

// Extract first image URL from content
export function extractFirstImage(content) {
  if (typeof content !== "string") return null;
  const match = content.match(/<img[^>]*src=["']([^"']+)["']/);
  return match ? match[1] : null;
}

// Get first paragraph from content (handles both HTML and Markdown)
export function firstParagraph(content) {
  if (!content) return "";

  let text = String(content);
  text = text.replace(/"/g, "'");

  // Remove markdown images
  text = text.replace(/!\[.*?\]\(.*?\)/g, " ");

  // Remove markdown links but keep the text
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove markdown headers
  text = text.replace(/^#{1,6}\s+/gm, "");

  // Remove markdown formatting
  text = text.replace(/(\*\*|__)(.*?)\1/g, "$2"); // bold
  text = text.replace(/(\*|_)(.*?)\1/g, "$2"); // italic
  text = text.replace(/`([^`]+)`/g, "$1"); // inline code

  // Remove markdown unordered and ordered list items
  text = text.replace(/^\s*([-*+]|\d+\.)\s+.*$/gm, " ");

  // First try to get first <p> tag content (for HTML)
  const pMatch = text.match(/<p[^>]*>(.*?)<\/p>/s);
  if (pMatch) {
    let firstPara = pMatch[1];
    // Strip any remaining HTML
    firstPara = firstPara.replace(/<[^>]*>/g, " ");
    // Clean whitespace
    firstPara = firstPara.replace(/\s+/g, " ").trim();
    return firstPara;
  }

  // For Markdown content - split by double newlines and find first text paragraph
  const paragraphs = text.split(/\n\s*\n/);
  for (const para of paragraphs) {
    let cleanPara = para.trim();

    // Skip frontmatter, empty paragraphs, and very short content
    if (!cleanPara || cleanPara.startsWith("---") || cleanPara.length < 10) {
      continue;
    }

    // Strip any remaining HTML
    cleanPara = cleanPara.replace(/<[^>]*>/g, " ");

    // Clean whitespace
    cleanPara = cleanPara.replace(/\s+/g, " ").trim();

    if (cleanPara) {
      return cleanPara;
    }
  }

  return "";
}

// Word-limited excerpt (handles Markdown)
export function excerptWords(content, maxWords = 30) {
  if (!content) return "";

  // Optimization: Truncate content to avoid processing huge strings
  // 20k chars is plenty for ~30 words even with heavy markup
  let text = String(content).slice(0, 20000);

  // Optimization: Return early if content looks like it starts with frontmatter
  // This matches the effective behavior where frontmatter results in empty output
  if (text.trim().startsWith("---")) return "";

  text = text.replace(/"/g, "'");

  // Remove markdown images
  text = text.replace(/!\[.*?\]\(.*?\)/g, " ");

  // Remove markdown links but keep the text
  text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove markdown headers
  text = text.replace(/^#{1,6}\s+/gm, "");

  // Remove markdown formatting
  text = text.replace(/(\*\*|__)(.*?)\1/g, "$2"); // bold
  text = text.replace(/(\*|_)(.*?)\1/g, "$2"); // italic
  text = text.replace(/`([^`]+)`/g, "$1"); // inline code

  // Remove markdown unordered and ordered list items
  text = text.replace(/^\s*([-*+]|\d+\.)\s+.*$/gm, " ");

  // Remove code blocks
  text = text.replace(/```[\s\S]*?```/g, " ");
  text = text.replace(/^    .*$/gm, " "); // indented code blocks

  // Strip HTML
  text = text.replace(/<[^>]*>/g, " ");

  // Clean whitespace
  text = text.replace(/\s+/g, " ").trim();

  // Skip frontmatter and find actual content
  const paragraphs = text.split(/\n\s*\n/);
  let cleanText = "";

  for (const para of paragraphs) {
    const cleanPara = para.trim();
    if (cleanPara && !cleanPara.startsWith("---") && cleanPara.length > 5) {
      cleanText += cleanPara + " ";
    }
  }

  text = cleanText.trim();
  if (!text) return "";

  const words = text.split(" ").filter((word) => word.length > 0);
  if (words.length <= maxWords) return text;

  return words.slice(0, maxWords).join(" ") + "...";
}

// Remove specific HTML tags
export function removeTags(content, tags = "p") {
  if (!content) return "";

  // Handle array, comma-separated string, or single tag
  let tagArray;
  if (Array.isArray(tags)) {
    tagArray = tags;
  } else if (typeof tags === "string") {
    tagArray = tags.split(",").map((tag) => tag.trim());
  } else {
    tagArray = [tags];
  }

  let result = content;
  tagArray.forEach((tag) => {
    let regex;
    if (tag === "img") {
      regex = new RegExp(`<${tag}[^>]*>`, "gs");
    } else {
      regex = new RegExp(`<${tag}[^>]*>.*?<\\/${tag}>`, "gs");
    }
    result = result.replace(regex, "");
  });

  return result;
}

// Keep only specific HTML tags
export function filterTags(content, tags = "p") {
  if (!content) return "";
  const source = String(content);

  let tagArray;
  if (Array.isArray(tags)) {
    tagArray = tags;
  } else if (typeof tags === "string") {
    tagArray = tags.split(",").map((tag) => tag.trim());
  } else {
    tagArray = [tags];
  }

  let matches = [];
  tagArray.forEach((tag) => {
    let regex;
    if (tag === "img") {
      regex = new RegExp(`<${tag}[^>]*>`, "gs");
    } else {
      regex = new RegExp(`<${tag}[^>]*>.*?<\\/${tag}>`, "gs");
    }
    const found = source.match(regex);
    if (found) {
      matches = matches.concat(found);
    }
  });

  return matches.join("");
}

// Remove empty HTML tags
export function removeEmptyTags(content) {
  if (!content) return "";
  let result = String(content);
  // This regex finds tags that are empty or contain only whitespace.
  return result.replace(/<(\w+)[^>]*>\s*<\/\1>/g, "");
}

// Strip HTML tags, return only the tags
export function stripText(content) {
  if (!content) return "";
  const tags = String(content).match(/<[^>]*>/g);
  return tags ? tags.join("") : "";
}

// Keep only <p> tags containing an <img> tag
export function keepParagraphsWithImages(content) {
  if (!content) return "";
  const source = String(content);
  const paragraphRegex = /<p[^>]*>.*?<\/p>/gs;
  const paragraphs = source.match(paragraphRegex);

  // Filter the paragraphs to keep only those containing an <img> tag
  const paragraphsWithImages = paragraphs.filter((p) => {
    // Use a regex to test if an <img> tag exists within the paragraph
    return /<img[^>]*>/.test(p);
  });

  // Join the filtered paragraphs back into a single string
  return paragraphsWithImages.join("");
}

// Get content from first image onwards
export function sliceFromFirstImage(content) {
  if (!content) return "";
  const source = String(content);
  const startIndex = source.search(/<p[^>]*>\s*<img/);
  return startIndex !== -1 ? source.slice(startIndex) : "";
}

// Get content before first image
export function sliceBeforeFirstImage(content) {
  if (!content) return "";
  const source = String(content);
  const endIndex = source.search(/<p[^>]*>\s*<img/);
  return endIndex !== -1 ? source.slice(0, endIndex) : source;
}

// Count words in text
export function numberOfWords(text) {
  if (typeof text !== "string") return 0;
  return text.trim().length ? text.trim().split(/\s+/).length : 0;
}

// Split text by separator
export function splitText(text, separator = ",") {
  if (typeof text !== "string") {
    return text;
  }
  return text.split(separator);
}

// Filter array by property path
export function filterData(arr, propertyPath, value) {
  if (!Array.isArray(arr)) {
    return arr;
  }
  return arr.filter((item) => {
    let current = item;
    const path = propertyPath.split(".");
    for (let i = 0; i < path.length; i++) {
      if (current === undefined || current === null) {
        return false;
      }
      current = current[path[i]];
    }
    return current !== value;
  });
}

// Check if URL is external
export function isExternal(url) {
  if (typeof url !== "string") {
    return false;
  }
  return url.startsWith("http://") || url.startsWith("https://");
}

// Extract year from date
export function getYear(date) {
  const d = date ? new Date(date) : new Date();
  if (isNaN(d.getTime())) return "";
  return String(d.getFullYear());
}

/**
 * Sanitize slug for safe filename
 */
export function sanitizeSlugForFilename(slug) {
  const MIN_FILENAME_SLUG_LENGTH = 3;
  if (typeof slug !== "string") return "note";

  const normalized = slug.trim().replace(/\.+/g, "-").split("/").join("-");

  const sanitized = normalized.replace(/[^a-zA-Z0-9-_]/g, "");
  if (!sanitized || sanitized.length < MIN_FILENAME_SLUG_LENGTH) return "note";
  return sanitized;
}

/**
 * Extract image URLs from markdown content
 */
export function extractImageUrls(content) {
  if (!content || typeof content !== "string") return [];
  const urls = [];
  const htmlImageRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let htmlMatch;
  while ((htmlMatch = htmlImageRegex.exec(content)) !== null) {
    if (htmlMatch[1]) urls.push(htmlMatch[1]);
  }
  return urls;
}

/**
 * Format a timestamp as "time ago"
 */
export function timeAgo(timestamp, options = {}) {
  const { maxDays = 30 } = options;
  if (!timestamp) return "long ago";
  const d = timestamp instanceof Date ? timestamp : new Date(timestamp);
  const ts = d.getTime();
  if (isNaN(ts)) return "some time ago";

  // A garden note's display date can be a scheduled `publish:` date in the
  // future — that's a deliberate release-scheduling convention, not a typo
  // (see the `publish:` frontmatter docs), and clamping the negative diff to
  // 0 used to report every scheduled note as "just now", however far out.
  const diff = Date.now() - ts;
  const future = diff < 0;
  const absDiff = Math.abs(diff);
  const minutes = Math.floor(absDiff / 60000);
  const hours = Math.floor(absDiff / 3600000);
  const days = Math.floor(absDiff / 86400000);

  if (future) {
    if (minutes < 1) return "just now";
    if (minutes < 60) return `in ${minutes}m`;
    if (hours < 24) return `in ${hours}h`;
    if (days < maxDays) return `in ${days}d`;
    return d.toLocaleDateString();
  }

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < maxDays) return `${days}d ago`;
  return d.toLocaleDateString();
}

/**
 * Validate email address
 */
export function validateEmail(email) {
  if (!email || typeof email !== "string") throw new Error("Email is required");
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) throw new Error("Invalid email format");
  return email.toLowerCase().trim();
}

/**
 * Generate a secure API key
 */
export function generateApiKey() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(32));
  return (
    "sg_" +
    Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
  );
}

/**
 * Deep merge two objects recursively
 * Options take precedence over defaults
 *
 * @param {Object} target - Base object (defaults)
 * @param {Object} source - Object to merge (overrides)
 * @returns {Object} Merged object with all nested properties
 *
 * @example
 * deepMerge(
 *   { db: { host: 'localhost', port: 5432 } },
 *   { db: { port: 3306 } }
 * )
 * // Returns: { db: { host: 'localhost', port: 3306 } }
 */
export function deepMerge(target = {}, ...sources) {
  return sources.reduce(
    (acc, source = {}) => {
      for (const key in source) {
        const sourceValue = source[key];
        const targetValue = acc[key];

        const bothObjects =
          sourceValue &&
          typeof sourceValue === "object" &&
          !Array.isArray(sourceValue) &&
          sourceValue !== null &&
          targetValue &&
          typeof targetValue === "object" &&
          !Array.isArray(targetValue) &&
          targetValue !== null;

        if (bothObjects) {
          acc[key] = deepMerge({ ...targetValue }, sourceValue);
        } else if (Array.isArray(sourceValue) && Array.isArray(targetValue)) {
          // Merge arrays and deduplicate primitives
          acc[key] = [...new Set([...targetValue, ...sourceValue])];
        } else {
          acc[key] = sourceValue;
        }
      }

      return acc;
    },
    { ...target },
  );
}

/**
 * Merge module config contributions with scalar conflict detection.
 * Arrays are concatenated (deduped), objects are recursed deeply,
 * but two modules setting the same scalar key at any depth is a hard error.
 * User config is applied last with no conflict check (user always wins).
 *
 * @param {Object} base          - Current finalConfig
 * @param {Array}  moduleEntries - Array of { moduleId: string, value: object }
 * @param {Object} userConfig    - Applied on top after all modules, no conflict check
 * @returns {Object}
 */
export function mergeModuleConfigs(base, moduleEntries, userConfig = {}) {
  const scalarOwners = new Map(); // dot-path → moduleId
  let acc = { ...base };

  for (const { moduleId, value } of moduleEntries) {
    acc = _mergeWithConflictCheck(acc, value, moduleId, scalarOwners, "");
  }

  return deepMerge(acc, userConfig); // user config wins silently, no check
}

function _mergeWithConflictCheck(
  target,
  source,
  moduleId,
  scalarOwners,
  pathPrefix,
) {
  const result = { ...target };

  for (const key of Object.keys(source)) {
    const fullPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    const sourceValue = source[key];
    const targetValue = result[key];

    const srcIsObj =
      sourceValue !== null &&
      typeof sourceValue === "object" &&
      !Array.isArray(sourceValue);
    const tgtIsObj =
      targetValue !== null &&
      typeof targetValue === "object" &&
      !Array.isArray(targetValue);

    if (srcIsObj && tgtIsObj) {
      // Both objects: recurse — conflict detection applies to their scalar leaves
      result[key] = _mergeWithConflictCheck(
        targetValue,
        sourceValue,
        moduleId,
        scalarOwners,
        fullPath,
      );
    } else if (Array.isArray(sourceValue) && Array.isArray(targetValue)) {
      // Both arrays: concat + dedup (same behavior as deepMerge)
      result[key] = [...new Set([...targetValue, ...sourceValue])];
    } else if (srcIsObj || Array.isArray(sourceValue)) {
      // Source is object/array, target was scalar/undefined: just assign
      result[key] = sourceValue;
    } else {
      // Scalar — enforce single-owner rule
      if (scalarOwners.has(fullPath)) {
        const prior = scalarOwners.get(fullPath);
        throw new Error(
          `Config Conflict: Key "${fullPath}" was claimed by both ` +
            `"${prior}" and "${moduleId}". ` +
            `Only one module may define a scalar config value. ` +
            `Use arrays or nested objects for multi-module contributions.`,
        );
      }
      scalarOwners.set(fullPath, moduleId);
      result[key] = sourceValue;
    }
  }

  return result;
}

/**
 * Generate a Cloudflare Image Transformation URL.
 *
 * Requires "Image Transformations" enabled in the Cloudflare dashboard.
 * Free tier: 5,000 unique transformations / month (cached — repeat requests
 * for the same src+options don't count against the limit).
 *
 * Pass `enabled: false` to return the original src (useful in dev where
 * Cloudflare isn't running and /cdn-cgi/image/ would 404).
 *
 * @example
 * // In an Astro component:
 * import { cfImage } from "@stnd/utils";
 * const src = cfImage(rawSrc, { width: 800 }, !import.meta.env.DEV);
 *
 * @param {string} src     - Original image path or absolute URL
 * @param {Object} opts    - Cloudflare transformation options
 * @param {boolean} [enabled=true] - Set false to bypass (dev mode)
 */
export function cfImage(src, opts = {}, enabled = true) {
  if (!src || !enabled) return src;
  // SVGs don't benefit from transformation
  if (src.endsWith(".svg")) return src;
  // Already transformed — prevent double-wrapping (e.g. extractImages() after parse())
  if (src.includes("/cdn-cgi/image/")) return src;

  const {
    width,
    height,
    quality = 85,
    format = "auto",
    fit,
    origins,
    ...rest
  } = opts;

  // Absolute URLs are skipped by default: transforming a third-party host would
  // require Cloudflare's "remote source" policy. But an image hosted on a zone
  // we own is a different case — there we can transform via that zone's own
  // path, which needs no special policy. `origins` is the opt-in list of hosts
  // to treat that way; without it the behaviour is unchanged.
  let origin = "";
  let target = src;
  if (/^(https?:)?\/\//i.test(src)) {
    const host = cfMatchOrigin(src, origins);
    if (!host) return src;
    origin = host.origin;
    target = host.pathname;
  }

  const params = [];
  if (format) params.push(`format=${format}`);
  if (quality != null) params.push(`quality=${quality}`);
  if (width) params.push(`width=${width}`);
  if (height) params.push(`height=${height}`);
  if (fit) params.push(`fit=${fit}`);
  for (const [k, v] of Object.entries(rest)) {
    if (v != null) params.push(`${k}=${v}`);
  }

  if (params.length === 0) return src;

  // Strip leading slash for the path component so the URL is well-formed
  const path = target.startsWith("/") ? target.slice(1) : target;
  return `${origin}/cdn-cgi/image/${params.join(",")}/${path}`;
}

/**
 * Resolve an absolute image URL against the caller's list of owned origins.
 *
 * @param {string} src        - Absolute (or protocol-relative) URL
 * @param {string[]} [origins] - Hosts we control, as "example.com" or
 *                               "https://example.com". Omit to own nothing.
 * @returns {{origin: string, pathname: string}|null} null when not ours
 */
function cfMatchOrigin(src, origins) {
  if (!Array.isArray(origins) || origins.length === 0) return null;
  let url;
  try {
    url = new URL(src.startsWith("//") ? `https:${src}` : src);
  } catch {
    return null;
  }
  const owned = origins.some((o) => {
    if (!o) return false;
    try {
      return new URL(o.includes("//") ? o : `https://${o}`).hostname === url.hostname;
    } catch {
      return false;
    }
  });
  if (!owned) return null;
  return { origin: url.origin, pathname: url.pathname };
}

/**
 * Generate a Cloudflare Image Transformations srcset string.
 *
 * @param {string} src
 * @param {Object} opts
 * @param {number[]} [opts.widths=[640,960,1280,1920]] - Breakpoint widths
 * @param {number}   [opts.quality=85]
 * @param {string}   [opts.format="auto"]
 * @param {number}   [opts.sharpen]
 * @param {boolean} [enabled=true]
 * @returns {string} srcset attribute value
 *
 * @example
 *   cfImageSrcset("/img/hero.jpg", { widths: [640, 960, 1280], quality: 80 })
 *   // "/cdn-cgi/image/format=auto,quality=80,width=640/img/hero.jpg 640w, ..."
 */
export function cfImageSrcset(src, opts = {}, enabled = true) {
  if (!src || !enabled || src.endsWith(".svg")) return "";
  const { widths = [640, 960, 1280, 1920], ...rest } = opts;
  // cfImage rend la source inchangée quand elle ne peut pas la transformer :
  // URL absolue (politique « remote source »), SVG, ou déjà transformée. Dans
  // ce cas les N candidats seraient identiques — un srcset invalide, que les
  // navigateurs résolvent en image de largeur nulle plutôt que de retomber sur
  // `src`. Mieux vaut n'émettre aucun srcset : `enhanceImages` omet alors
  // l'attribut et le `src` seul s'affiche normalement.
  if (cfImage(src, { ...rest, width: widths[0] }, enabled) === src) return "";
  return widths
    .map((w) => `${cfImage(src, { ...rest, width: w })} ${w}w`)
    .join(", ");
}

// ─── App Config Store ────────────────────────────────────────────────────────

/**
 * Filename Utilities
 */
export {
  sanitizeFilename,
  makeUniqueFilename,
  filenameConstants,
} from "./filename.js";
export * from "./css.js";
