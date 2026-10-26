/**
 * Built-in ::patterns — Layout & containers — heroes, columns, grids, splits, screen breaks.
 *
 * Same shape an app uses for `press.patterns` in its index.module.js:
 * `name: { type, priority, handler }`.
 */
import { splitContent } from "./shared.js";

export default {
  // Hero sizing - wraps in div to allow markdown processing
  hero: {
    type: "smart",
    priority: 50,
    handler: (match) => {
      return `<div class="hero">

${match.content}

</div>`;
    },
  },
  full: {
    type: "smart",
    priority: 50,
    handler: (match) => {
      return `<div class="full">

${match.content}

</div>`;
    },
  },
  // Feature sizing - wraps in div to allow markdown processing
  feature: {
    type: "smart",
    priority: 50,
    handler: (match) => {
      return `<div class="feature">

${match.content}

</div>`;
    },
  },
  // Feature sizing - wraps in div to allow markdown processing
  editorial: {
    type: "smart",
    priority: 50,
    handler: (match) => {
      return `<div class="editorial">

${match.content}

</div>`;
    },
  },
  // Excerpt block - wraps in div to allow markdown processing
  excerpt: {
    type: "smart",
    priority: 50,
    handler: (match) => {
      return `<div class="excerpt">

${match.content}

</div>`;
    },
  },
  /**
   * Register Inline Patterns
   * Single-line directives with immediate content
   */

  // Spacing utilities
  space: {
    type: "inline",
    priority: 60,
    handler: (match) => {
      const sizeMap = { small: "2", medium: "4", large: "6", xlarge: "8" };
      const size = (match.value || "").trim();
      return `<div class="space-${sizeMap[size] || "4"}"></div>\n`;
    },
  },
  // Columns layout (doesn't split, just wraps - use ::split for multi-column)
  columns: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const cols = match.args || "2";
      const items = splitContent(match.content);

      // If content has --- separators, create proper columns
      if (items.length > 1) {
        let html = `<div class="columns-${cols}">\n`;
        items.forEach((item) => {
          html += `<div class="column">

${item}

</div>\n`;
        });
        html += `</div>\n`;
        return html;
      }

      // Otherwise just wrap the content
      return `<div class="columns-${cols}">

${match.content}

</div>\n`;
    },
  },
  // Card container
  card: {
    type: "smart",
    priority: 40,
    handler: (match) => {
      return `<div class="card">

${match.content}

</div>\n`;
    },
  },
  // Cards grid (auto-detect count from --- separators)
  cards: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const cards = splitContent(match.content);
      const count = cards.length;

      let html = `<div class="grid-${count}">\n`;
      cards.forEach((card) => {
        html += `<div class="sm:row card">

${card}

</div>\n`;
      });
      html += `</div>\n`;
      return html;
    },
  },
  // Container variants - full block (with ::end for multi-paragraph content)
  "full-block": {
    type: "block",
    priority: 40,
    handler: (match) => {
      const align = (match.args || "").trim();
      const alignClass = align ? `text-${align}` : "";
      return `<div class="full ${alignClass}">

${match.content}

</div>\n`;
    },
  },
  "hero-block": {
    type: "block",
    priority: 40,
    handler: (match) => {
      const align = (match.args || "").trim();
      const alignClass = align ? `text-${align}` : "";
      return `<div class="full ${alignClass}">

${match.content}

</div>\n`;
    },
  },
  // Container variants - narrow
  narrow: {
    type: "block",
    priority: 40,
    handler: (match) => {
      return `<div class="narrow">

${match.content}

</div>\n`;
    },
  },
  small: {
    type: "block",
    priority: 40,
    handler: (match) => {
      return `<div class="narrow">

${match.content}

</div>\n`;
    },
  },
  // Wide block (with ::end for multi-paragraph content)
  "wide-block": {
    type: "block",
    priority: 40,
    handler: (match) => {
      return `<div class="wide">

${match.content}

</div>\n`;
    },
  },
  wide: {
    type: "block",
    priority: 40,
    handler: (match) => {
      return `<div class="wide">

${match.content}

</div>\n`;
    },
  },
  "feature-block": {
    type: "block",
    priority: 40,
    handler: (match) => {
      return `<div class="wide">

${match.content}

</div>\n`;
    },
  },
  // Grid layout
  grid: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const items = splitContent(match.content);
      const count = items.length;

      let html = `<div class="grid-${count}">\n`;
      items.forEach((item) => {
        // Strip empty div tags that may result from removed HTML code blocks
        const cleanedItem = item.replace(/<div>\s*<\/div>/g, "").trim();
        html += `<div class="sm:row">

${cleanedItem}

</div>\n`;
      });
      html += `</div>\n`;
      return html;
    },
  },
  // Split layout (e.g., ::split 8/4)
  split: {
    type: "block",
    priority: 40,
    handler: (match) => {
      const sizes = (match.args || "")
        .split("/")
        .map((n) => parseInt(n, 10))
        .filter((n) => !isNaN(n) && n > 0);
      const cols = splitContent(match.content);

      let html = '<div class="grid">\n';
      cols.forEach((col, i) => {
        const span = sizes[i] || Math.max(1, Math.floor(12 / cols.length));
        html += `<div class="sm:row col-${span}">

${col}

</div>\n`;
      });
      html += "</div>\n";
      return html;
    },
  },
  // Screen separation & paginated sections
  // Standalone: ::screen or ::screen full
  // Block: ::screen ... ::end or ::screen full ... ::end
  screen: {
    type: "dual",
    priority: 50,
    handler: (match) => {
      const variant = (match.args || match.value || "").trim();
      const variantClass = variant ? ` screen-${variant}` : "";

      if (match.type === "block") {
        return `<section class="stnd-screen-section${variantClass}" data-screen-section data-media-stop>\n\n${match.content}\n\n</section>\n`;
      }

      const html = `<hr class="stnd-screen-break${variantClass}" data-screen-break data-media-stop />\n`;
      if (match.context && typeof match.context.preserve === "function") {
        return match.context.preserve(html, true);
      }
      return html;
    },
  },
  // Alias: ::screen-break (standalone)
  "screen-break": {
    type: "standalone",
    priority: 50,
    handler: (match) => {
      const variant = (match.value || "").trim();
      const variantClass = variant ? ` screen-${variant}` : "";
      const html = `<hr class="stnd-screen-break${variantClass}" data-screen-break data-media-stop />\n`;
      if (match.context && typeof match.context.preserve === "function") {
        return match.context.preserve(html, true);
      }
      return html;
    },
  },
};
