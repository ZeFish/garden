/**
 * Typography Plugin: Mycelial Grafts
 *
 * Post-processes rendered HTML to inject subtle AI-generated connections (grafts)
 * without editing the source markdown files.
 *
 * @plugin typography-grafts
 * @stage post
 */

import { parseHTML } from "linkedom";

export const detect = () => true;

export const transform = (html, context = {}) => {
  const grafts = context.grafts || [];
  if (grafts.length === 0) return html;

  // Use linkedom to parse HTML content
  const { document } = parseHTML(`<div id="graft-root">${html}</div>`);
  const root = document.getElementById("graft-root");
  if (!root) return html;

  // Walk text nodes, skipping protected parents
  function walk(node) {
    if (node.nodeType === 3) { // Text Node
      const parent = node.parentNode;
      if (!parent) return;

      const tagName = parent.tagName?.toLowerCase();
      // Do not graft links inside existing links, headings, code blocks, etc.
      if (["a", "pre", "code", "script", "style", "h1", "h2", "h3", "h4", "h5", "h6", "button", "title"].includes(tagName)) {
        return;
      }

      const text = node.nodeValue || "";
      const matches = [];

      for (const graft of grafts) {
        const index = text.indexOf(graft.phrase);
        if (index !== -1) {
          matches.push({ graft, index });
        }
      }

      if (matches.length === 0) return;

      // Sort by index to replace left-to-right
      matches.sort((a, b) => a.index - b.index);

      let lastIndex = 0;
      const fragments = [];

      for (const match of matches) {
        // Skip overlapping matches
        if (match.index < lastIndex) continue;

        // Text before phrase
        if (match.index > lastIndex) {
          fragments.push(document.createTextNode(text.substring(lastIndex, match.index)));
        }

        // Create graft link — canonical to the TARGET author's own domain
        // (their verified custom domain, else standard.garden), not the
        // current page's origin. Mirrors Author.getNoteUrl/getPublicBaseUrl
        // in apps/stnd.gd (packages/press can't import app-level models).
        const a = document.createElement("a");
        const isPersonal = !!(
          match.graft.custom_domain && match.graft.custom_domain_verified
        );
        const base = isPersonal
          ? `https://${match.graft.custom_domain}`
          : "https://standard.garden";
        const path =
          !isPersonal && match.graft.target_username
            ? `/@${match.graft.target_username}/${match.graft.target_slug}`
            : `/${match.graft.target_slug}`;

        a.setAttribute("href", `${base}${path}`);
        a.setAttribute("class", "mycelial-graft");
        a.setAttribute("title", `Mycelial Graft: Connects to '${match.graft.target_title}'`);
        a.setAttribute("data-astro-prefetch", "");
        a.textContent = match.graft.phrase;

        fragments.push(a);
        lastIndex = match.index + match.graft.phrase.length;
      }

      // Remaining text
      if (lastIndex < text.length) {
        fragments.push(document.createTextNode(text.substring(lastIndex)));
      }

      // Replace node with fragments
      if (fragments.length > 0) {
        const nextNode = node.nextSibling;
        for (const frag of fragments) {
          parent.insertBefore(frag, nextNode);
        }
        parent.removeChild(node);
      }
      return;
    }

    if (node.childNodes) {
      const children = Array.from(node.childNodes);
      for (const child of children) {
        walk(child);
      }
    }
  }

  walk(root);
  return root.innerHTML;
};

export const metadata = {
  name: "Grafts",
  id: "typography-grafts",
  description: "Post-processes HTML to wrap generated mycelial grafts in subtle links",
  version: "1.0.0",
  stage: "post",
  priority: 25, // Runs during post-processing stage
  locale: "all",
};
