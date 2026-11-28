/**
 * Doc-comment → Markdown, shared across every source language in this repo.
 *
 * `packages/styles` and `packages/ui` both already carry structured `/** *\/`
 * doc comments — but until now they used two unrelated dialects: `@prop {type}
 * name desc` in CSS, and the real JSDoc `@property {type} [name] - desc` in
 * most `.svelte` files. This module speaks the ONE shared vocabulary (real
 * JSDoc tags: `@component`/`@typedef`, `@description`, `@property`,
 * `@example`, `@since`/`@see`/`@author`/`@version`/`@license`), so a CSS
 * partial and a Svelte component render through the exact same engine. A
 * per-language adapter (`scss-docs.js`, `ui-docs.js`) only needs to hand this
 * module raw comment text — everything past that point is one code path.
 *
 * Lives in `@stnd/modules/manual` so any Standard project can turn JSDoc/SCSS/
 * component source comments directly into manual pages without drifting from
 * the implementation.
 *
 * Three behaviours are load-bearing and look arbitrary without the context
 * that produced them (a full survey of every doc comment already in
 * packages/styles and packages/ui before this was written):
 *
 * 1. Tags are matched against a CLOSED list, never against /^@\w+/. SCSS/CSS
 *    at-rules (`@use`, `@media`, `@mixin`, `@include`, `@for`, `@each`, `@if`,
 *    `@supports`, `@keyframes`) appear inside doc comments in this repo, and
 *    JS/TS decorators or type annotations could just as easily collide.
 * 2. An open `@example` suspends tag scanning entirely. Example bodies were
 *    already found containing raw Astro/Svelte markup (`<Panel side="right">`)
 *    that looks tag-shaped and unfenced HTML that would otherwise render live.
 * 3. Example bodies are always fenced, with a fence long enough to survive
 *    backticks inside the example itself. Press runs markdown-it with
 *    `html: true` — an unfenced `<article class="card">` in a doc comment
 *    renders as a live element on the docs page, not as sample code. This
 *    already happened once for real (see git history on _standard-07-base.scss).
 */

/**
 * Tags that carry documentation. Everything else starting with `@` is left
 * alone — see note 1 above. `heading` tags become the block title; `meta`
 * tags collect into a footer line; the rest have bespoke handling.
 */
import { previewOf, declaredValues } from "@stnd/styles/token-docs";

const TAGS = {
  component: "heading",
  name: "heading",
  typedef: "typedef",
  group: "category",
  category: "category",
  description: "prose",
  property: "property",
  example: "example",
  since: "meta",
  version: "meta",
  author: "meta",
  license: "meta",
  package: "meta",
  see: "meta",
  link: "meta",
};

/** Doc comments are `/** … *\/`; `/*! … *\/` is the preserved-banner variant. */
export const BLOCK_RE = /\/\*[*!]([\s\S]*?)\*\//g;

/**
 * The `{ ... }` body matching the brace at `source[openAt]`. Shared by
 * `scss-docs.js` (a mixin's body) and `ui-docs.js` (a TS `interface Props`
 * body) — both need "find the matching close brace", nothing language-specific.
 */
export function braceBody(source, openAt) {
  let depth = 1;
  let i = openAt + 1;
  while (i < source.length && depth > 0) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") depth--;
    i++;
  }
  return source.slice(openAt + 1, i - 1);
}

/** Strip the ` * ` gutter from a comment line without eating example indentation. */
function stripGutter(line) {
  const m = line.match(/^[ \t]*\*[ ]?(.*)$/);
  return m ? m[1] : line.replace(/^[ \t]*/, "");
}

/** A custom property gets a small live preview of itself before its name (see `previewOf`); anything else gets nothing. */
const tokenPreview = (name) => (/^--[a-z0-9-]+$/.test(name) ? previewOf(name) : "");

/** Table cells break on `|`. */
function cell(text) {
  return String(text ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fence long enough to survive its own content: a body containing ``` would
 * end a three-backtick fence early and spill the rest of the page into it.
 */
function fenceFor(body) {
  let longest = 0;
  for (const run of body.match(/`+/g) || []) longest = Math.max(longest, run.length);
  return "`".repeat(Math.max(3, longest + 1));
}

/**
 * `@property {type} name description` (CSS: classes/tokens, no dash, no
 * optional marker) AND the real JSDoc `@property {type} [name] - description`
 * (component props: bracket = optional, dash separates name from prose) —
 * one regex, both dialects, because a Svelte file's existing @property lines
 * must parse exactly as they already read without being rewritten first.
 */
function parseProperty(value) {
  const typed = value.match(/^\{([^}]*)\}\s*(\[[^\]]+\]|\S+)\s*(?:[-–—]\s*)?(.*)$/);
  if (typed) {
    const [, type, rawName, desc] = typed;
    const optional = /^\[.*\]$/.test(rawName);
    return { type: type.trim(), name: optional ? rawName.slice(1, -1) : rawName, optional, desc: desc.trim() };
  }
  const untyped = value.match(/^(\[[^\]]+\]|\S+)\s*(?:[-–—]\s*)?(.*)$/);
  if (untyped) {
    const [, rawName, desc] = untyped;
    const optional = /^\[.*\]$/.test(rawName);
    return { type: "", name: optional ? rawName.slice(1, -1) : rawName, optional, desc: desc.trim() };
  }
  return { type: "", name: value, optional: false, desc: "" };
}

/** One `/** … *\/` block → its parsed parts. */
function parseBlock(raw) {
  const block = {
    heading: null,
    category: null,
    prose: [],
    props: [],
    examples: [],
    meta: [],
    unknown: [],
  };

  let example = null; // open example: { lang, caption, lines }
  let prose = null; // open prose paragraph being continued

  for (const rawLine of raw.split("\n")) {
    const line = stripGutter(rawLine);
    const trimmed = line.trim();
    const tagMatch = trimmed.match(/^@([a-zA-Z][\w-]*)(?:\s+([\s\S]*))?$/);
    const tag = tagMatch && TAGS[tagMatch[1].toLowerCase()] ? tagMatch[1].toLowerCase() : null;

    // An open example swallows everything until a KNOWN tag — note 2 above.
    if (example) {
      if (tag) {
        block.examples.push(example);
        example = null;
      } else {
        example.lines.push(line);
        continue;
      }
    }

    if (!tag) {
      // Untagged lines continue whatever is open. Losing them is not an
      // option: description text in this repo mostly lives on continuation
      // lines, not on the @description line itself.
      if (!trimmed) {
        prose = null;
        continue;
      }
      if (tagMatch) {
        block.unknown.push(trimmed);
        continue;
      }
      if (prose) prose.push(trimmed);
      else block.prose.push((prose = [trimmed]));
      continue;
    }

    prose = null;
    const value = (tagMatch[2] || "").trim();
    const kind = TAGS[tag];

    if (kind === "heading") block.heading = block.heading || value;
    else if (kind === "typedef") {
      // `@typedef {Object} ComboboxProps` — the component's own top-level
      // props type reads better as a plain "Props" heading than its literal
      // TS name; a nested shape (`ComboboxOption`, used inside an `options`
      // array) keeps its real name since there's no generic word for it.
      const m = value.match(/\{[^}]*\}\s*(\w+)/);
      const name = m ? m[1] : value;
      block.heading = block.heading || (name.endsWith("Props") ? "Props" : name);
    } else if (kind === "category") block.category = block.category || value;
    else if (kind === "prose") block.prose.push((prose = [value]));
    else if (kind === "meta") block.meta.push({ tag, value });
    else if (kind === "example") {
      // `@example`, `@example html`, `@example html - Basic card structure`,
      // but ALSO bare captions with no dash and no language at all —
      // `@example Basic`, `@example Card thumbnail (…)` — already used this
      // way in this repo. A leading word is only ever treated as the fence
      // language if it's one we actually recognize; anything else is the
      // whole value read as caption, dash or not, so "Basic" doesn't get
      // fenced as ` ```Basic ` and "Card thumbnail (…)" isn't silently
      // dropped for lacking a dash.
      const known = value.match(/^(html|astro|svelte|jsx|tsx|js|javascript|ts|typescript|css|scss|bash|sh|shell|json|yaml|md|markdown)\b\s*(?:[-–—]\s*)?(.*)$/i);
      if (known) {
        // explicitLang matters beyond the fence: it's the ONLY thing that
        // gates rendering a second, LIVE copy of the example (see
        // blockToMarkdown). Several examples in this repo are pure SCSS
        // (@media/$variables — no lang given, defaults to "html" for the
        // fence only) or HTML that can't legally stand alone (a `<body
        // class="...">` snippet meant to be copied INTO a real page, not
        // dropped into this one) — neither should get a live section just
        // because the fence happens to render as html by default.
        example = { lang: known[1].toLowerCase(), explicitLang: true, caption: known[2] || "", lines: [] };
      } else {
        example = { lang: "", explicitLang: false, caption: value, lines: [] };
      }
    } else if (kind === "property") {
      block.props.push(parseProperty(value));
    }
  }

  if (example) block.examples.push(example);
  return block;
}

/** Trim blank lines off both ends without touching interior indentation. */
function trimEnds(lines) {
  let a = 0;
  let b = lines.length;
  while (a < b && !lines[a].trim()) a++;
  while (b > a && !lines[b - 1].trim()) b--;
  return lines.slice(a, b);
}

/** A `- item` / `1. item` line — CommonMark can start a list right under a
 *  lead-in line with no blank line between them, so this only needs to
 *  detect list lines, not require one first. */
const LIST_ITEM_RE = /^(?:[-*+]|\d+[.)])\s+\S/;

/**
 * One accumulated prose paragraph → text. Plain wrapped sentences join with
 * spaces (that's what "continuation line" means for prose). But a comment
 * often wraps a `- item` list across lines with no blank line separating
 * them from each other or from a lead-in sentence — joining THOSE with
 * spaces collapses the list into one run-on line and markdown-it never sees
 * list markers at the start of a line. Preserve real newlines instead
 * whenever any line in the paragraph looks like a list item.
 */
function renderProsePara(lines) {
  return lines.some((l) => LIST_ITEM_RE.test(l)) ? lines.join("\n") : lines.join(" ");
}

/** A parsed block → Markdown. Page `#` comes from frontmatter, so blocks are `##`. */
export function blockToMarkdown(block, values = null) {
  const out = [];
  if (block.heading) out.push(`## ${block.heading}`, "");
  if (block.category) out.push(`\`${block.category}\``, "");

  for (const para of block.prose) {
    const text = renderProsePara(para).trim();
    if (text) out.push(text, "");
  }

  if (block.props.length) {
    // Check if any property in this block has a type other than "variable", "class", "mixin", "token".
    // When all properties are CSS tokens/variables/classes, omit the type column, producing a clean 2-column table.
    const hasMeaningfulType = block.props.some(
      (p) => p.type && !["variable", "class", "mixin", "token"].includes(p.type.toLowerCase()),
    );
    // A custom property also shows its value, read from the declaration in the same file:
    // the description says what it is, the code says what it is set to, and only one of
    // them is typed by hand.
    const withValue = !!values && block.props.some((p) => values.has(p.name));
    const valueCell = (p) => {
      const v = values?.get(p.name);
      if (v === undefined) return "";
      const dataMatch = v.match(/^url\(["']?data:([^;,]+)/);
      if (dataMatch) {
        return `\`url("data:${dataMatch[1]},…")\``;
      }
      return `\`${cell(v.length > 80 ? `${v.slice(0, 80)}…` : v)}\``;
    };
    const header = [hasMeaningfulType && "Type", "Name", "Description", withValue && "Value"].filter(Boolean);
    out.push(`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`);
    for (const p of block.props) {
      const name = p.optional ? `${p.name}?` : p.name;
      const cells = [
        hasMeaningfulType && cell(p.type),
        `${tokenPreview(name)}\`${cell(name)}\``,
        cell(p.desc),
        withValue && valueCell(p),
      ].filter((c) => c !== false);
      out.push(`| ${cells.join(" | ")} |`);
    }
    out.push("");
  }

  for (const ex of block.examples) {
    const body = trimEnds(ex.lines).join("\n");
    if (!body.trim()) continue;
    if (ex.caption) out.push(`**${ex.caption.trim()}**`, "");
    const lang = ex.lang || "html";
    const fence = fenceFor(body);
    out.push(`${fence}${lang}`, body, fence, "");

    // A second, LIVE copy of the same markup, actually rendered — safe only
    // when the SOURCE explicitly wrote `@example html`, never from the
    // fence's own "default to html" fallback. Two real cases in this repo
    // would otherwise misfire: a pure-SCSS example with no lang tag (fences
    // as html for lack of anything better, but there's no markup to render)
    // and an HTML example that isn't legally standalone (a `<body
    // class="...">` snippet meant to be copied into a real page's own body,
    // not dropped into this one — browsers silently strip a nested <body>).
    if (ex.explicitLang && lang === "html") {
      out.push("**Live**", "", `<div class="stnd-doc-live">\n${body}\n</div>`, "");
    }
  }

  // A block made up ENTIRELY of unrecognized tags is not a doc block that
  // happens to carry one extra tag — it's an internal `@param`/`@type`
  // comment on some unrelated helper function, caught only because BLOCK_RE
  // matches every `/** */` in the file, not just the ones meant as public
  // docs. Real source components carry plenty of those (Panel.svelte has a
  // `@param {boolean} value` on an internal callback, for instance) — show
  // unknown tags ONLY when the block has other real content worth pairing
  // them with; otherwise drop the whole block silently.
  const hasRealContent =
    block.heading || block.category || block.prose.length || block.props.length || block.examples.length;
  if (block.unknown.length && hasRealContent) {
    out.push(...block.unknown.map((u) => `- ${u}`), "");
  }

  if (block.meta.length) {
    out.push(block.meta.map((m) => `*${m.tag}* ${m.value}`).join(" · "), "");
  }

  return out.join("\n");
}

/** Every `/** … *\/` doc comment in `source`, parsed. */
export function parseDocBlocks(source) {
  const blocks = [];
  for (const match of String(source || "").matchAll(BLOCK_RE)) {
    blocks.push(parseBlock(match[1]));
  }
  return blocks;
}

/**
 * A block with no heading/category/props/examples/meta — just bare prose,
 * no `@` tag anywhere — reads as documentation ONLY when it's the file's
 * first doc comment (several components write their whole description that
 * way, no tags at all). The same shape occurring LATER in the file is
 * almost always an internal helper's `/** what this function does *\/`
 * comment, caught only because it happens to use the same comment syntax —
 * e.g. `/** Build the list of page numbers to show, with ellipsis gaps. *\/`
 * a few lines above an unrelated `function getPageNumbers(...)`.
 */
export function isIntentionalDoc(block, index) {
  const hasStructure =
    block.heading || block.category || block.props.length || block.examples.length || block.meta.length;
  if (hasStructure) return true;
  return index === 0 && block.prose.length > 0;
}

/** Whole source → Markdown for its documented blocks (empty string if none). */
export function docBlocksToMarkdown(source) {
  const values = declaredValues(source);
  return parseDocBlocks(source)
    .filter(isIntentionalDoc)
    .map((block) => blockToMarkdown(block, values).trim())
    .filter(Boolean)
    .join("\n\n");
}
