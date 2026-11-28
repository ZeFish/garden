/**
 * Component doc generation (`.astro` / `.svelte`). Doc-comment parsing itself
 * lives in `doc-comments.js`, shared with `scss-docs.js` — `.svelte` files
 * mostly document props via a JSDoc `@typedef {Object} XProps` + `@property
 * {type} [name] - desc` block, which the shared parser reads directly.
 *
 * `.astro` files document props via a plain TypeScript `interface Props { ... }`
 * with per-field `/** doc *\/` comments. This module reads that interface and
 * turns its fields into the same `props` shape the shared renderer draws.
 */

import { parseDocBlocks, blockToMarkdown, braceBody, isIntentionalDoc } from "./doc-comments.js";

/** Strip a `/** ... *\/` field comment down to its plain text. */
function cleanFieldComment(raw) {
  return raw
    .split("\n")
    .map((line) => line.replace(/^[ \t]*\*[ ]?/, "").trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * `interface Props { ... }` → the same `{ type, name, optional, desc }`
 * shape `doc-comments.js` produces from `@property` tags.
 */
function extractInterfaceProps(source) {
  const m = source.match(/interface\s+Props\s*\{/);
  if (!m) return [];
  const openAt = m.index + m[0].length - 1;
  const body = braceBody(source, openAt);

  const props = [];
  const OPEN = { "{": "}", "(": ")", "[": "]", "<": ">" };
  const CLOSE = new Set(Object.values(OPEN));
  let i = 0;

  while (i < body.length) {
    let doc = "";
    while (i < body.length) {
      const rest = body.slice(i);
      const ws = rest.match(/^\s+/);
      if (ws) {
        i += ws[0].length;
        continue;
      }
      const commentMatch = rest.match(/^\/\*\*([\s\S]*?)\*\//);
      if (commentMatch) {
        doc = commentMatch[1];
        i += commentMatch[0].length;
        continue;
      }
      break;
    }
    if (i >= body.length) break;

    const head = body.slice(i);
    const indexSig = head.match(/^\[[^\]]*\]\??\s*:/);
    const field = head.match(/^([A-Za-z_$][\w$]*)(\?)?\s*:/);

    if (!indexSig && !field) {
      i += 1;
      continue;
    }

    const skip = indexSig || field;
    i += skip[0].length;

    let depth = 0;
    const typeStart = i;
    while (i < body.length) {
      const ch = body[i];
      if (OPEN[ch]) depth++;
      else if (CLOSE.has(ch)) depth--;
      else if (depth === 0 && (ch === ";" || ch === ",")) break;
      i++;
    }
    const type = body.slice(typeStart, i).trim();
    i++;

    if (field) {
      props.push({
        type,
        name: field[1],
        optional: Boolean(field[2]),
        desc: doc ? cleanFieldComment(doc) : "",
      });
    }
  }

  return props;
}

/** Whole `.astro`/`.svelte` source → Markdown. */
export function componentDocsToMarkdown(source) {
  const blocks = parseDocBlocks(source).filter(isIntentionalDoc);
  const interfaceProps = extractInterfaceProps(source);

  if (interfaceProps.length) {
    let target = blocks.find((b) => b.heading === "Props");
    if (!target) {
      target = { heading: "Props", category: null, prose: [], props: [], examples: [], meta: [], unknown: [] };
      blocks.push(target);
    }
    target.props.push(...interfaceProps);
  }

  return blocks
    .map((b) => blockToMarkdown(b).trim())
    .filter(Boolean)
    .join("\n\n");
}
