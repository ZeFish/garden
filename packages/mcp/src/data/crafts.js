/**
 * Standard Framework — The Three Crafts (Master Blueprints)
 *
 * Exposes foundational mental models, invariants, and architectural conventions
 * for Writers, Builders, and Craftsmen.
 */

export const CRAFTS = {
  writer: {
    id: "writer",
    name: "The Writer",
    title: "The Writer: Plain-Text Publishing & Digital Garden",
    focus: "Markdown authoring, Obsidian vault sync, note lifecycle, and book typography",
    laws: [
      "No hard-wrapping lines in any Markdown file (.md) for Obsidian and terminal compatibility",
      "Typesetting dignity: text measure adheres to optical reading widths (40-44rem)",
      "Note lifecycle: status is declared via frontmatter (maturity: seed | sprout | evergreen; visibility: public | unlisted | private)",
      "Zero build lock-in: notes stay pure CommonMark, GFM tables, and standard [[wikilinks]]"
    ],
    frontmatterSpec: {
      required: ["title"],
      optional: [
        "maturity (seed | sprout | evergreen)",
        "visibility (public | unlisted | private)",
        "publish (boolean)",
        "created (ISO date)",
        "modified (ISO date)",
        "theme (theme-name)",
        "intention (inky | technical | prose | poster | editor | canvas | compact)",
        "tags (list)"
      ]
    },
    scaffoldingCommand: "stnd new my-garden --template garden",
    guideUrl: "https://stnd.build/manual/standards/writer"
  },

  builder: {
    id: "builder",
    name: "The Builder",
    title: "The Builder: Vertical Slices, Edge Runtime & The Eight Laws",
    focus: "Architecture, modular isolation, Cloudflare Workers, and non-negotiable invariants",
    laws: [
      "1. No backward compatibility: Pre-release; deprecated code is deleted, never shimmed.",
      "2. DRY: Reuse before you write.",
      "3. Logic-less .astro files: Business logic belongs in domain models (modules/core/models/) or actions.",
      "4. Vertical-slice modules: Use @modules/, never relative climbs. Slices never import sibling feature slices.",
      "5. Minimal src/: Place application code inside modules/.",
      "6. Agent Lock: Do not touch lines marked `// @agents lock true` without explicit permission.",
      "7. Fatal Errors: Every fatal error must link to a diagnostic page on stnd.build.",
      "8. Build & Secrets: Always verify with `pnpm build` and pre-push ratchets. Secrets never go in wrangler.toml."
    ],
    architecture: {
      layer0: "Design Tokens & Foundations (tokens.yaml, @stnd/styles)",
      layer1: "Semantic Primitives & Reset (native HTML pre-styled)",
      layer2: "Swiss Grid & Layout Utilities (_standard-04-grid.scss, 12-col grid)",
      layer3: "Vertical-Slice Modules & App Engine (@stnd/core, modules/*, index.module.js)"
    },
    scaffoldingCommand: "stnd module <feature-name>",
    guideUrl: "https://stnd.build/manual/modules/builder"
  },

  craftsman: {
    id: "craftsman",
    name: "The Craftsman",
    title: "The Craftsman: Mathematical Harmonics & Visual Systems",
    focus: "OKLCH design tokens, 1rlh rhythmic harmonics, fluid typography, and live Workshop",
    laws: [
      "Zero hardcoded colors: 100% of colors must consume @stnd/styles OKLCH tokens (var(--color-*)).",
      "1rlh rhythmic harmonics: Spacing and line heights must follow the root line-height grid (0.5rlh, 1rlh, 1.5rlh, 2rlh).",
      "Fluid typography: Font sizes derive strictly from the harmonic type ladder (var(--step--1) to var(--step-5)).",
      "Vanilla First: 90% of UI needs no JavaScript — rely on semantic HTML and utility tokens before creating components.",
      "Interactive workshop: Press `]` anytime in development to test design tokens live in the browser."
    ],
    constants: {
      silverRatio: 1.414,
      goldenRatio: 1.618,
      baselineRhythm: "1rlh",
      colorSpace: "OKLCH (guaranteed AAA contrast)"
    },
    scaffoldingCommand: "stnd new my-design --template landing",
    guideUrl: "https://stnd.build/manual/standards/craftsman"
  }
};

export function getCraftGuide(craftName) {
  if (!craftName) return Object.values(CRAFTS);
  const key = craftName.toLowerCase();
  return CRAFTS[key] || null;
}
