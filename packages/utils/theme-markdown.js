/**
 * Pure parser and Obsidian compiler for file-over-app theme notes (`type: theme`).
 *
 * Canonical theme notes place flat design tokens directly at the frontmatter
 * root (matching Layer 3 per-note frontmatter syntax) and optional standard CSS
 * inside fenced ` ```css ` (or ` ```css global `) blocks. Zero external or Node
 * dependencies so this runs identically in Node scripts, esbuild bundles
 * (Obsidian desktop/mobile), and edge workers.
 */

import { QUOTED_TOKEN_SET } from "./theme-tokens.js";

/** Reserved frontmatter keys that are note/theme metadata, never CSS tokens. */
export const THEME_META_KEYS = new Set([
  "type",
  "theme",
  "id",
  "title",
  "label",
  "description",
  "fonts",
  "selector",
  "scss-imports",
  "aliases",
  "created",
  "modified",
  "tags",
  "publish",
  "visibility",
  "mode",
  "maturity",
  "status",
  "cssclasses",
  "cssClasses",
  "snippet",
  "permalink",
  "order",
  "garden-url",
  "garden-short",
  "last_audited",
  "audit_interval_days",
  "next_audit",
  "audit_priority",
  "position",
]);

/**
 * Split leading YAML frontmatter (`--- ... ---`) from the Markdown body.
 * Handles an optional UTF-8 BOM and both LF and CRLF line endings.
 *
 * @param {string} markdown
 * @returns {{ rawFrontmatter: string, body: string }}
 */
export function splitFrontmatter(markdown) {
  const text = String(markdown || "").replace(/^\uFEFF/, "");
  const match = text.match(
    /^---[ \t]*\r?\n([\s\S]*?\r?\n)?---[ \t]*(?:\r?\n|$)/,
  );
  if (!match) {
    return { rawFrontmatter: "", body: text };
  }
  const rawFrontmatter = (match[1] || "").replace(/\r?\n$/, "");
  const body = text.slice(match[0].length);
  return { rawFrontmatter, body };
}

/** Strip trailing inline `# comment` outside quotes when preceded by whitespace. */
function stripInlineYamlComment(value) {
  let quote = null;
  let escaped = false;
  for (let i = 0; i < value.length; i++) {
    const ch = value[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (quote === '"' && ch === "\\") {
      escaped = true;
      continue;
    }
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (
      ch === "#" &&
      ((i === 0 && !/^#[0-9a-fA-F]{3,8}(?:\s|$)/.test(value)) ||
        (i > 0 && /\s/.test(value[i - 1])))
    ) {
      return value.slice(0, i).trim();
    }
  }
  return value.trim();
}

function unescapeDoubleQuoted(inner) {
  return inner.replace(/\\(["\\ntr/])/g, (_, ch) => {
    if (ch === "n") return "\n";
    if (ch === "t") return "\t";
    if (ch === "r") return "\r";
    return ch;
  });
}

function parseYamlScalar(raw) {
  const s = stripInlineYamlComment(String(raw || "").trim());
  if (!s || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;

  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return unescapeDoubleQuoted(s.slice(1, -1));
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) {
    return s.slice(1, -1).replace(/''/g, "'");
  }
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (Number.isFinite(num)) return num;
  }
  return s;
}

function parseInlineList(raw) {
  const inner = raw.slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let current = "";
  let quote = null;
  let escaped = false;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (quote === '"' && ch === "\\") {
      current += ch;
      escaped = true;
      continue;
    }
    if (quote) {
      current += ch;
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ",") {
      const parsed = parseYamlScalar(current);
      if (parsed !== null && parsed !== "") items.push(parsed);
      current = "";
      continue;
    }
    current += ch;
  }
  const tail = parseYamlScalar(current);
  if (tail !== null && tail !== "") items.push(tail);
  return items;
}

/**
 * Lightweight zero-dependency YAML parser covering flat frontmatter values,
 * quoted scalars, block scalars (`|` / `|-`), inline lists, and block lists.
 *
 * @param {string} yamlText
 * @returns {Record<string, unknown>}
 */
export function parseSimpleYaml(yamlText) {
  const out = {};
  if (!yamlText) return out;

  const lines = String(yamlText).replace(/\r\n/g, "\n").split("\n");
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) {
      i++;
      continue;
    }

    const keyMatch = line.match(
      /^(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_.-]+))\s*:(.*)$/,
    );
    if (!keyMatch) {
      i++;
      continue;
    }

    const key = keyMatch[1] || keyMatch[2] || keyMatch[3];
    const rawRest = keyMatch[4].trim();

    if (/^[|>][-+]?(\s+#.*)?$/.test(rawRest)) {
      const indicator = rawRest[0];
      const chomp = rawRest[1] === "-" ? "strip" : rawRest[1] === "+" ? "keep" : "clip";
      const blockLines = [];
      i++;
      while (i < lines.length) {
        const next = lines[i];
        if (!next.trim() || /^[ \t]+/.test(next)) {
          blockLines.push(next);
          i++;
        } else {
          break;
        }
      }
      const nonEmpty = blockLines.filter((l) => l.trim().length > 0);
      const minIndent = nonEmpty.reduce((min, l) => {
        const indent = l.match(/^[ \t]*/)[0].length;
        return Math.min(min, indent);
      }, Infinity);
      const stripped = blockLines.map((l) =>
        minIndent < Infinity && l.length >= minIndent ? l.slice(minIndent) : l.trim(),
      );
      while (stripped.length > 0 && stripped[stripped.length - 1] === "") {
        stripped.pop();
      }
      let joined =
        indicator === ">"
          ? stripped.join(" ").replace(/\s+/g, " ").trim()
          : stripped.join("\n");
      if (chomp === "clip" && joined.length > 0) joined += "\n";
      out[key] = joined;
      continue;
    }

    const cleanedRest = stripInlineYamlComment(rawRest);
    if (!cleanedRest) {
      const list = [];
      let j = i + 1;
      let sawList = false;
      while (j < lines.length) {
        const next = lines[j];
        if (!next.trim() || /^\s*#/.test(next)) {
          j++;
          continue;
        }
        const itemMatch = next.match(/^[ \t]+-\s*(.*)$/);
        if (itemMatch) {
          sawList = true;
          const itemVal = parseYamlScalar(itemMatch[1]);
          if (itemVal !== null) list.push(itemVal);
          j++;
        } else if (/^[ \t]+/.test(next)) {
          j++;
        } else {
          break;
        }
      }
      out[key] = sawList ? list : null;
      i = j;
      continue;
    }

    if (cleanedRest.startsWith("[") && cleanedRest.endsWith("]")) {
      out[key] = parseInlineList(cleanedRest);
      i++;
      continue;
    }

    out[key] = parseYamlScalar(rawRest);
    i++;
  }

  return out;
}

/**
 * Extract design token entries from a flat frontmatter object.
 * Filters out reserved note/theme metadata, empty values, objects, and booleans.
 *
 * @param {Record<string, unknown>} frontmatter
 * @returns {Record<string, string>}
 */
export function extractThemeTokens(frontmatter) {
  const tokens = {};
  if (!frontmatter || typeof frontmatter !== "object") return tokens;

  for (const [key, val] of Object.entries(frontmatter)) {
    if (THEME_META_KEYS.has(key)) continue;
    if (!/^[a-z][a-z0-9-]*$/.test(key)) continue;
    if (val == null || val === "") continue;
    if (typeof val === "object" || typeof val === "boolean") continue;
    tokens[key] = String(val);
  }
  return tokens;
}

/**
 * Hoist top-level `@font-face { ... }` blocks out of CSS so they are never
 * nested inside a theme selector wrapper.
 *
 * @param {string} css
 * @returns {{ scoped: string, fontFaces: string[] }}
 */
function hoistFontFaces(css) {
  const fontFaces = [];
  let scoped = "";
  let i = 0;
  let lastEmit = 0;
  let depth = 0;
  let quote = null;
  let inComment = false;

  while (i < css.length) {
    const ch = css[i];
    const next = css[i + 1];

    if (inComment) {
      if (ch === "*" && next === "/") {
        inComment = false;
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (quote) {
      if (ch === "\\" && quote !== "'") {
        i += 2;
        continue;
      }
      if (ch === "\\" && quote === "'") {
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }

    if (ch === "/" && next === "*") {
      inComment = true;
      i += 2;
      continue;
    }

    if (ch === '"' || ch === "'") {
      quote = ch;
      i++;
      continue;
    }

    if (depth === 0 && ch === "@" && css.slice(i, i + 10).toLowerCase() === "@font-face" && /[\s{]/.test(css[i + 10] || "")) {
      const start = i;
      let j = i + 10;
      let blockDepth = 0;
      let bQuote = null;
      let bComment = false;
      let foundOpen = false;

      while (j < css.length) {
        const c = css[j];
        const n = css[j + 1];
        if (bComment) {
          if (c === "*" && n === "/") {
            bComment = false;
            j += 2;
            continue;
          }
          j++;
          continue;
        }
        if (bQuote) {
          if (c === "\\") {
            j += 2;
            continue;
          }
          if (c === bQuote) bQuote = null;
          j++;
          continue;
        }
        if (c === "/" && n === "*") {
          bComment = true;
          j += 2;
          continue;
        }
        if (c === '"' || c === "'") {
          bQuote = c;
          j++;
          continue;
        }
        if (c === "{") {
          blockDepth++;
          foundOpen = true;
        } else if (c === "}") {
          blockDepth--;
          if (foundOpen && blockDepth === 0) {
            j++;
            break;
          }
        }
        j++;
      }

      if (foundOpen && blockDepth === 0) {
        scoped += css.slice(lastEmit, start);
        fontFaces.push(css.slice(start, j).trim());
        lastEmit = j;
        i = j;
        continue;
      }
    }

    if (ch === "{") depth++;
    else if (ch === "}") depth = Math.max(0, depth - 1);
    i++;
  }

  scoped += css.slice(lastEmit);
  return { scoped: scoped.trim(), fontFaces };
}

/**
 * Extract ` ```css ` and ` ```css global ` fenced blocks from a Markdown body.
 * Strips single-line `//` comments defensively without touching URLs (`https://`, `data:`),
 * and hoists any `@font-face` blocks out of scoped blocks into `globalBlocks`.
 *
 * @param {string} body
 * @returns {{ scopedBlocks: string[], globalBlocks: string[], blocks: Array<{ info: string, code: string }> }}
 */
export function extractCssFences(body) {
  const fenceRe = /```css([ \t]+[^\r\n]*)?\r?\n([\s\S]*?)```/gi;
  const blocks = [];
  const scopedBlocks = [];
  const globalBlocks = [];

  for (const match of String(body || "").matchAll(fenceRe)) {
    const info = (match[1] || "").trim().toLowerCase();
    const cleaned = (match[2] || "").replace(/^[ \t]*\/\/.*$/gm, "").trim();
    if (!cleaned) continue;

    blocks.push({ info, code: cleaned });

    const isGlobal = /\bglobal\b/.test(info);
    if (isGlobal) {
      globalBlocks.push(cleaned);
    } else {
      const { scoped, fontFaces } = hoistFontFaces(cleaned);
      if (fontFaces.length > 0) globalBlocks.push(...fontFaces);
      if (scoped) scopedBlocks.push(scoped);
    }
  }

  return { scopedBlocks, globalBlocks, blocks };
}

/**
 * Format a theme token value for CSS custom-property emission.
 * Multi-word unquoted font names (e.g. `EB Garamond`) are quoted automatically
 * while explicit stacks, `var(...)` references, and numbers pass through verbatim.
 *
 * @param {string} key
 * @param {string | number} val
 * @returns {string}
 */
export function formatTokenCssValue(key, val) {
  const str = String(val);
  if (
    QUOTED_TOKEN_SET.has(key) &&
    typeof val === "string" &&
    str.includes(" ") &&
    !str.includes('"') &&
    !str.includes("'") &&
    !str.includes(",") &&
    !str.includes("var(")
  ) {
    return `"${str}"`;
  }
  return str;
}

/**
 * Parse a canonical theme Markdown note (`type: theme`) into structured metadata,
 * flat design tokens, and optional scoped/global CSS blocks.
 *
 * @param {string} markdown
 * @param {{ fallbackId?: string, frontmatter?: Record<string, unknown>, parseYaml?: (s: string) => unknown }} [options]
 */
export function parseThemeMarkdown(
  markdown,
  { fallbackId = "", frontmatter, parseYaml } = {},
) {
  const { rawFrontmatter, body } = splitFrontmatter(markdown);
  const fm =
    frontmatter ??
    (rawFrontmatter
      ? (parseYaml ? parseYaml(rawFrontmatter) : parseSimpleYaml(rawFrontmatter))
      : {}) ??
    {};

  const rawId = fm.theme ?? fm.id ?? fallbackId;
  const id = String(rawId || "").trim().toLowerCase();
  const label = String(
    fm.title ?? fm.label ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : ""),
  ).trim();
  const description =
    typeof fm.description === "string" ? fm.description.trim() : "";
  const fonts = Array.isArray(fm.fonts)
    ? fm.fonts.map((f) => String(f || "").trim()).filter(Boolean)
    : [];
  const defaultSelector = `:root[data-theme="${id}"],\n[data-theme="${id}"]`;
  const selector =
    typeof fm.selector === "string" && fm.selector.trim()
      ? fm.selector.trim()
      : defaultSelector;
  const scssImports = Array.isArray(fm["scss-imports"])
    ? fm["scss-imports"].map((s) => String(s || "").trim()).filter(Boolean)
    : [];

  const tokens = extractThemeTokens(fm);
  const { scopedBlocks, globalBlocks } = extractCssFences(body);

  return {
    id,
    label,
    description,
    selector,
    fonts,
    scssImports,
    meta: fm,
    tokens,
    css: scopedBlocks.join("\n\n"),
    globalCss: globalBlocks.join("\n\n"),
    body,
  };
}

const LEGACY_WRAPPER_RE =
  /^(?:body\.stnd-adapter\[data-stnd-theme=["']?[^"'\]]+["']?\]|body\.stnd-color|:root\[data-theme=["']?[^"'\]]+["']?\](?:\s*,\s*\[data-theme=["']?[^"'\]]+["']?\])?|\[data-theme=["']?[^"'\]]+["']?\])\s*\{/;

/**
 * Compile a vault theme Markdown note into Obsidian-ready CSS scoped to
 * `body.stnd-adapter[data-stnd-theme="<id>"]`. Supports canonical flat
 * frontmatter + standard CSS notes as well as legacy wrapped vault theme notes.
 *
 * @param {string} markdown
 * @param {{ themeId?: string, frontmatter?: Record<string, unknown>, mapSelectors?: (css: string) => string }} [options]
 * @returns {string}
 */
export function compileThemeNoteToObsidianCss(
  markdown,
  { themeId, frontmatter, mapSelectors } = {},
) {
  const parsed = parseThemeMarkdown(markdown, {
    fallbackId: themeId || "",
    frontmatter,
  });
  const id = String(themeId || parsed.id).trim().toLowerCase();
  if (!id) return "";

  const targetSelector = `body.stnd-adapter[data-stnd-theme="${id}"]`;
  const blocks = [];

  const tokenEntries = Object.entries(parsed.tokens);
  if (tokenEntries.length > 0) {
    const tokenDecls = tokenEntries
      .map(([k, v]) => `  --${k}: ${formatTokenCssValue(k, v)};`)
      .join("\n");
    blocks.push(`${targetSelector} {\n${tokenDecls}\n}`);
  }

  if (parsed.css) {
    const trimmed = parsed.css.trim();
    if (LEGACY_WRAPPER_RE.test(trimmed)) {
      const normalized = trimmed
        .replace(
          /body\.stnd-adapter\[data-stnd-theme=["']?[^"'\]]+["']?\]/g,
          targetSelector,
        )
        .replace(/body\.stnd-color\b/g, targetSelector)
        .replace(
          /:root\[data-theme=["']?[^"'\]]+["']?\]\s*,\s*\[data-theme=["']?[^"'\]]+["']?\]/g,
          targetSelector,
        )
        .replace(
          /(?::root)?\[data-theme=["']?[^"'\]]+["']?\]/g,
          targetSelector,
        );
      // Skip selector mapping if the legacy note already contains Obsidian dual selectors.
      const alreadyObsidian =
        /\.markdown-reading-view\b|\.HyperMD-/.test(normalized);
      const mapped =
        mapSelectors && !alreadyObsidian ? mapSelectors(normalized) : normalized;
      if (mapped.trim()) blocks.push(mapped.trim());
    } else {
      const mapped = (mapSelectors ? mapSelectors(trimmed) : trimmed).trim();
      if (mapped) {
        blocks.push(`${targetSelector} {\n${mapped}\n}`);
      }
    }
  }

  if (parsed.globalCss) {
    blocks.push(parsed.globalCss.trim());
  }

  return blocks.filter(Boolean).join("\n\n");
}
