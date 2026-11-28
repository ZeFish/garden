/**
 * SCSS-specific doc generation. Doc-comment parsing itself (the `@component`/
 * `@property`/`@example` vocabulary) lives in `doc-comments.js`, shared with
 * `ui-docs.js` — this file only adds what's specific to SCSS source: reading
 * the `generate-scale` token-scale mixin directly out of the code.
 */

import { docBlocksToMarkdown, braceBody } from "./doc-comments.js";

export { docBlocksToMarkdown as scssDocsToMarkdown };

/**
 * Documents the `generate-scale($prefix, $property)` pattern: a mixin that
 * takes one shared token scale and stamps it into N CSS properties via
 * `@include generate-scale(prefix, property);`. `_standard-50-utilities.scss`
 * calls it 36 times, producing ~936 of the file's ~960 classes from that one
 * scale — hand-documenting each output class would mean transcribing the same
 * 26-row table 36 times and immediately drifting the moment a call is added.
 * This reads the generator instead: the scale once, then one row per call.
 *
 * Deliberately narrow to the one mixin shape actually observed in this
 * package (a mixin taking exactly `$prefix, $property` whose body assigns a
 * `$scales:` map) — not a general SCSS mixin interpreter.
 */

/** Table cells break on `|`. */
function cell(text) {
  return String(text ?? "")
    .replace(/\|/g, "\\|")
    .replace(/\s+/g, " ")
    .trim();
}

/** Parse a `$scales: ( "key": value, ... );` map, keeping section comments. */
function parseScalesMap(mixinBody) {
  const m = mixinBody.match(/\$scales\s*:\s*\(/);
  if (!m) return null;
  const openAt = m.index + m[0].length - 1;
  // Paren/brace-swap ONLY to find where the map's closing `)` is (values like
  // `var(--scale-d5)` nest parens too, so brace-counting can't run on `(`/`)`
  // directly) — braceBody's return slice must come from the ORIGINAL text, or
  // every `var(...)` value in the map comes back as `var{...}`.
  const guide = mixinBody.replace(/\(/g, "{").replace(/\)/g, "}");
  let depth = 1;
  let i = openAt + 1;
  while (i < guide.length && depth > 0) {
    if (guide[i] === "{") depth++;
    else if (guide[i] === "}") depth--;
    i++;
  }
  const mapBody = mixinBody.slice(openAt + 1, i - 1);

  // Scan comments and `"key": value,` entries as one interleaved token
  // stream in document order, rather than splitting by line — this package
  // has at least one section comment spanning five source lines (the
  // trim/leading naming-collision warning), which a per-line match would
  // silently drop instead of attaching to the entry that follows it.
  const entries = [];
  let pendingSection = null;
  const tokenRe = /\/\*([\s\S]*?)\*\/|"([^"]*)"\s*:\s*([^,]+),?/g;
  let tok;
  while ((tok = tokenRe.exec(mapBody))) {
    if (tok[1] !== undefined) {
      pendingSection = tok[1].replace(/\s+/g, " ").trim();
    } else {
      entries.push({ suffix: tok[2], value: tok[3].trim(), section: pendingSection });
      pendingSection = null; // a comment marks the START of its group, not every member
    }
  }
  return entries;
}

/** The class name(s) a call produces, per the mixin's own `@if $suffix == ""` branch. */
function classPatternFor(prefix) {
  return `\`.${prefix}\` / \`.${prefix}-{suffix}\``;
}

/**
 * @media conditions enclosing every character offset in `source`, as a stack
 * snapshot taken after each `{`/`}`. One pass over the whole file regardless
 * of how many call sites need an answer, rather than a re-scan per call.
 */
function mediaContextByOffset(source) {
  const atOffset = new Map();
  let depth = 0;
  let pendingMedia = null;
  const stack = [];
  for (let i = 0; i < source.length; i++) {
    if (source.startsWith("@media", i) && /[\s(]/.test(source[i + 6] || "")) {
      const brace = source.indexOf("{", i);
      pendingMedia = source.slice(i + "@media".length, brace).trim();
    }
    const ch = source[i];
    if (ch === "{") {
      depth++;
      if (pendingMedia !== null) {
        stack.push({ depth, cond: pendingMedia });
        pendingMedia = null;
      }
    } else if (ch === "}") {
      if (stack.length && stack[stack.length - 1].depth === depth) stack.pop();
      depth--;
    }
    atOffset.set(i, stack.length ? stack[stack.length - 1].cond : null);
  }
  return atOffset;
}

export function scssGeneratorsToMarkdown(source) {
  const src = String(source || "");
  const out = [];
  const mediaAt = mediaContextByOffset(src);

  const mixinRe = /@mixin\s+([\w-]+)\s*\(\s*\$prefix\s*,\s*\$property\s*\)\s*\{/g;
  let mixinMatch;
  while ((mixinMatch = mixinRe.exec(src))) {
    const mixinName = mixinMatch[1];
    const body = braceBody(src, mixinMatch.index + mixinMatch[0].length - 1);
    const scale = parseScalesMap(body);
    if (!scale || !scale.length) continue;

    const includeRe = new RegExp(
      `@include\\s+${mixinName}\\s*\\(\\s*([^,]+?)\\s*,\\s*([^)]+?)\\s*\\)\\s*;`,
      "g",
    );
    const calls = [];
    let includeMatch;
    while ((includeMatch = includeRe.exec(src))) {
      calls.push({
        prefix: includeMatch[1].trim().replace(/\\:/g, ":"),
        property: includeMatch[2].trim(),
        media: mediaAt.get(includeMatch.index) ?? null,
      });
    }
    if (!calls.length) continue;

    out.push(
      `One scale, stamped into ${calls.length} CSS properties by \`@include ${mixinName}(prefix, property)\` — one row below per call in the source. \`.{prefix}\` is the bare class (the scale's default entry below); \`.{prefix}-{suffix}\` covers the rest of the scale.`,
      "",
    );

    // A short section comment ("Industrial T-shirt Scale") reads fine as an
    // inline suffix on the row it introduces. A longer one is prose, not a
    // label — a caveat about the whole group (see the trim/leading naming
    // collision below) — and stuffing it into a table cell as "trim — *…*"
    // produces one unreadable run-on cell instead of a note anyone would
    // actually read. Break the table, print it as its own paragraph, resume.
    const SECTION_LABEL_MAX = 60;
    out.push("| Suffix | Value |", "| --- | --- |");
    for (const e of scale) {
      const isLongNote = e.section && e.section.length > SECTION_LABEL_MAX;
      if (isLongNote) {
        out.push("", cell(e.section), "", "| Suffix | Value |", "| --- | --- |");
      }
      const label = e.suffix === "" ? "*(bare)*" : e.suffix;
      const inlineLabel = e.section && !isLongNote ? ` — *${cell(e.section)}*` : "";
      out.push(`| ${cell(label)}${inlineLabel} | \`${cell(e.value)}\` |`);
    }
    out.push("");

    out.push("| Prefix | CSS property | Breakpoint | Classes |", "| --- | --- | --- | --- |");
    for (const c of calls) {
      out.push(
        `| \`${cell(c.prefix)}\` | \`${cell(c.property)}\` | ${c.media ? cell(c.media) : "—"} | ${classPatternFor(cell(c.prefix))} |`,
      );
    }
    out.push("");
  }

  return out.join("\n").trim();
}

/**
 * A section label from a source banner, in a form fit for a heading: the banners are
 * written in capitals (`WIDTH`, `TYPOGRAPHY — Size`), which reads as shouting on a page.
 * `&` becomes "and" so it cannot be escaped twice on the way to the table of contents.
 */
function tidyTitle(title) {
  // Sentence case throughout ("Line Height" → "Line height"): the banners mix capitals
  // and title case, and nothing on these pages needs an acronym kept.
  const sentence = (part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
  return title
    .split(/\s+[—–-]\s+/)
    .map(sentence)
    .join(": ")
    .replace(/&/g, "and");
}

/**
 * A live sample of a utility class, drawn with the class itself, for the sections where
 * that means something (type size and weight, colours, backgrounds, shadows, borders,
 * radius). Layout classes (`.flex`, `.hidden`, widths…) have nothing to show on their own.
 * The `stnd-preserve` attribute keeps Press's cleanup from dropping an empty box.
 */
function classPreview(section, selector) {
  const first = selector.split(",")[0].trim();
  if (!/^\.[a-z0-9-]+$/i.test(first)) return "";
  const cls = first.slice(1);
  const name = tidyTitle(section || "").toLowerCase();
  const base = "display:inline-block;vertical-align:middle;margin-right:.5em;";
  const span = (style, inner) =>
    `<span class="${cls}" stnd-preserve="cls" style="${base}${style}">${inner}</span>`;
  if (/^typography: (size|weight|transform)/.test(name)) return span("", "Aa");
  if (/^colors/.test(name)) return span("", "Aa");
  if (/^backgrounds/.test(name))
    return span("width:2.2em;height:1.2em;border-radius:.3em;box-shadow:var(--shadow-border)", "&nbsp;");
  if (/^shadows/.test(name))
    return span("width:2.2em;height:1.2em;border-radius:.3em;background:var(--color-surface-raised)", "&nbsp;");
  if (/^borders/.test(name)) return span("width:2.2em;height:1.2em;border-radius:.3em", "&nbsp;");
  if (/^border radius/.test(name))
    return span("width:1.4em;height:1.4em;background:var(--color-fill-tertiary);border:var(--border)", "&nbsp;");
  return "";
}

/**
 * What each section of the utility classes is for, written once here and shown under
 * its heading. They explain the section; the class list and the values stay generated
 * from the stylesheet, so nothing here can drift from the code.
 */
const SECTION_NOTES = [
  [/^width/, "Widths the generated `w-*` scale does not cover: viewport units (`screen`), intrinsic sizes (`min`, `max`, `fit`) and the reading and mobile measures."],
  [/^height/, "Heights the generated `h-*` scale does not cover: viewport units and intrinsic sizes."],
  [/^display/, "Display keywords. `.hidden` removes an element from the layout; the flex and grid helpers are under Flexbox and on the Grid System page."],
  [/^position/, "The positioning keywords."],
  [/^flexbox/, "Flex containers and the usual alignment, wrapping and distribution helpers. Children of a `.flex` have their rhythm margin removed so it never stacks with the gap (see Rhythm)."],
  [/^layout helpers/, "Centering, full-bleed breakouts and screen-height sections, for laying out a whole page."],
  [/^typography: size/, "The optical type scale as classes, `.text-xs` to `.text-6xl`; each is also reachable as `.text-scale-*`. They read the `--scale-*` tokens ([Optical harmony scale](/manual/css/token#optical-harmony-scale-sizes))."],
  [/^typography: weight/, "Font weights, from the `--font-weight-*` tokens ([Typography](/manual/css/typography#typography-system))."],
  [/^typography: line height/, "Compact and relaxed line heights (`--line-height-compact`, `--line-height-relaxed`)."],
  [/^typography: alignment/, "Text alignment."],
  [/^typography: transform/, "Case transforms."],
  [/^typography: wrapping/, "Wrapping, text-box trim (optical alignment to the baseline grid) and truncation."],
  [/^colors: text/, "Text colour by role (`.text-muted`, `.text-subtle`, `.text-accent` read the [colour roles: semantic tokens](/manual/css/color#semantic-tokens)) and the font-family roles (`.font-*`)."],
  [/^colors: status/, "Text coloured by status: `--color-success`, `--color-warning`, `--color-error`, `--color-info` ([Semantic tokens](/manual/css/color#semantic-tokens))."],
  [/^colors: named/, "Text coloured by hue, from `--color-red` to `--color-pink` ([Semantic tokens](/manual/css/color#semantic-tokens))."],
  [/^backgrounds: semantic/, "Backgrounds from the role and surface tokens ([Surfaces and elevation](/manual/css/color#surfaces-elevation-colors)), plus the translucent `.bg-glass`."],
  [/^backgrounds: named/, "Backgrounds from the hue palette ([Semantic tokens](/manual/css/color#semantic-tokens))."],
  [/^invert/, "`.invert` flips a subtree to the opposite colour scheme."],
  [/^shadows/, "Elevation as classes: each sets `box-shadow` to the matching `--shadow-*` token ([Shadows and elevation](/manual/css/token#shadows-elevation)). They are `!important`, so a utility wins over a component's own shadow."],
  [/^borders/, "Border strokes (`--border`, `--border-accent`) and single sides."],
  [/^border radius/, "Corners from `--radius-sm`, `--radius` and `--radius-lg`, and the fully round ([Stroke, radius and filters](/manual/css/token#stroke-radius-filters))."],
  [/^multi-column/, "CSS multi-column flow for long lists and text: column counts, gaps, rules, and keeping an item whole."],
  [/^accessibility/, "Visually hidden text for screen readers, removing decoration or bullets, and hyphenation and wrapping resets."],
  [/^spacing: gaps/, "`.gap-compact`: a gap of `--trim`, the compact step of the baseline."],
  [/^responsive breakpoints/, "Classes that apply at one breakpoint: the `sm:`, `md:` and `lg:` prefixes, and `.only` helpers that show an element at a single size ([Breakpoints](/manual/css/token#breakpoints))."],
];

/**
 * Documents every hand-written literal class — `.text-2xs`, `.bg-red`,
 * `.rounded-lg`, and the rest that `generate-scale` doesn't produce — so the
 * page shows the *whole* prefix vocabulary (`text-`, `bg-`, `border-`,
 * `shadow-`, `rounded-`, the `sm:`/`md:`/`lg:` breakpoint prefixes…), not
 * just the generated ~900. Grouped under the file's own
 * `/* SECTION HEADER *\/` comment blocks, one row per class with its first
 * declared property as a "what this does" hint.
 *
 * A rule counts as documentable if it's genuinely top-level, or nested
 * exactly one level inside an `@media` block (the responsive-prefix
 * classes) — never nested inside another *selector* (skips `& :not(...) *`,
 * `li::before`, and the `@media (prefers-color-scheme: dark)` re-declaration
 * of `.invert`, which would otherwise show up as a confusing duplicate row).
 */
/**
 * Extract all `/* === *\/ /* SECTION TITLE *\/ /* === *\/` banner titles
 * from a stylesheet (excluding internal `MIXIN:` banners).
 */
export function extractUtilitySections(source) {
  const src = String(source || "");
  const sectionRe = /\/\*\s*=+\s*\*\/\s*\n\/\*\s+([A-Z][^\n*]*?)\s+\*\/\s*\n\/\*\s*=+\s*\*\//g;
  const titles = [];
  let sm;
  while ((sm = sectionRe.exec(src))) {
    const title = sm[1].trim();
    if (!title.startsWith("MIXIN:")) titles.push(title);
  }
  return titles;
}

export function scssLiteralClassesToMarkdown(source, sectionFilter = null) {
  const src = String(source || "");

  // Exclude the generate-scale mixin's own definition — its own body's
  // braces would otherwise be mistaken for a rule, and its *output* classes
  // are already covered by scssGeneratorsToMarkdown above.
  const mixinDefMatch = src.match(/@mixin\s+generate-scale\s*\([^)]*\)\s*\{/);
  let mixinStart = -1;
  let mixinEnd = -1;
  if (mixinDefMatch) {
    mixinStart = mixinDefMatch.index;
    const openAt = mixinStart + mixinDefMatch[0].length - 1;
    mixinEnd = openAt + 1 + braceBody(src, openAt).length + 1;
  }

  const mediaAt = mediaContextByOffset(src);
  const depthAt = new Int32Array(src.length + 1);
  {
    let depth = 0;
    for (let i = 0; i < src.length; i++) {
      depthAt[i] = depth;
      if (src[i] === "{") depth++;
      else if (src[i] === "}") depth--;
    }
  }

  // This file's own section convention: a `====` divider, a label line, a
  // second `====` divider.
  const sectionRe = /\/\*\s*=+\s*\*\/\s*\n\/\*\s+([A-Z][^\n*]*?)\s+\*\/\s*\n\/\*\s*=+\s*\*\//g;
  const sections = [];
  let sm;
  while ((sm = sectionRe.exec(src))) sections.push({ title: sm[1].trim(), index: sm.index });
  const sectionFor = (offset) => {
    let title = null;
    for (const s of sections) {
      if (s.index <= offset) title = s.title;
      else break;
    }
    return title;
  };

  // A single forward scan, one `{` at a time — but NOT a flat "every brace
  // in the file" pass: after handling a rule we jump `pos` to just past
  // that rule's own closing `}` (via braceBody, which already resolves
  // nested braces correctly), so a class's internal nesting (`& :not(...) *`,
  // `li::before`) is never revisited as if it were its own top-level
  // selector. The one exception is an at-rule (`@media`, `@supports`) —
  // there we only step past its opening `{` and keep scanning normally, so
  // the rules nested *inside* it (the sm:/md:/lg: breakpoint classes) get
  // discovered as their own entries instead of being swallowed whole.
  const rows = [];
  let pos = 0;
  while (pos < src.length) {
    const openAt = src.indexOf("{", pos);
    if (openAt === -1) break;

    if (openAt >= mixinStart && openAt < mixinEnd) {
      pos = mixinEnd;
      continue;
    }

    // Strip comments, brace-less at-rules, and stray `}` before checking
    // what this is. A `/* SECTION HEADER */` divider sitting between the
    // previous rule and this one is part of the slice, and left in would
    // make a perfectly good `.block { ... }` look like it starts with
    // "/*", dropping the first class in every section. A bare
    // `@include generate-scale(min-w, min-width);` (no braces of its own)
    // has the same effect on whatever class follows it. And stepping
    // *into* an at-rule (`@media`) without ever separately consuming its
    // own closing brace leaves a stray `}` (e.g. after
    // `@media (prefers-color-scheme: dark) { .invert {...} }`) that leaks
    // into the next rule's slice the same way.
    const selectorText = src
      .slice(pos, openAt)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/@[\w-]+[^;{]*;/g, "")
      .replace(/\}/g, "")
      .trim();
    if (selectorText.startsWith("@")) {
      pos = openAt + 1;
      continue;
    }

    const body = braceBody(src, openAt);
    pos = openAt + 1 + body.length + 1;
    if (!selectorText.startsWith(".")) continue;

    const depth = depthAt[openAt];
    const media = mediaAt.get(openAt) ?? null;
    // Depth-1 only counts if that one level is a responsive breakpoint
    // (max-/min-width) — not e.g. `@media (prefers-color-scheme: dark)`
    // re-declaring `.invert`, which would otherwise show up as a confusing
    // duplicate of the real top-level `.invert` rule.
    const isDocumentable = depth === 0 || (depth === 1 && media && /width/.test(media));
    if (!isDocumentable) continue;

    // The first direct declaration line — nested blocks (`&`, `li::before`,
    // pseudo-classes) always come after a rule's own declarations in this
    // file, so "first declaration-shaped line" never reaches into one.
    const declLine = body
      .split("\n")
      .map((l) => l.trim())
      .find((l) => /^[\w-]+\s*:\s*[^;]+;/.test(l));
    const decl = declLine ? declLine.replace(/;\s*$/, "") : "";

    const section = sectionFor(openAt);
    if (sectionFilter && !sectionFilter(section)) continue;

    rows.push({
      section,
      selector: selectorText.replace(/\s*\n\s*/g, " "),
      decl,
    });
  }

  if (!rows.length) return "";

  const out = [];
  let lastSection = Symbol("unset");
  for (const r of rows) {
    if (r.section !== lastSection) {
      const title = tidyTitle(r.section || "Other");
      const note = SECTION_NOTES.find(([re]) => re.test(title.toLowerCase()))?.[1];
      out.push(`### ${title}`, "");
      if (note) out.push(note, "");
      out.push("| Class | Declares |", "| --- | --- |");
      lastSection = r.section;
    }
    const classes = r.selector
      .split(",")
      .map((s) => `\`${cell(s.trim())}\``)
      .join(", ");
    out.push(`| ${classPreview(r.section, r.selector)}${classes} | ${declOrDash(r.decl)} |`);
  }

  return out.join("\n").trim();
}

function declOrDash(decl) {
  return decl ? `\`${cell(decl)}\`` : "—";
}
