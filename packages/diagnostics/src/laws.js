/**
 * Standard Framework - The Non-Negotiable Laws and Core Conventions.
 * Source of truth: the laws list in the root README.md (keep this file in step with it)
 */

export const LAWS = [
  {
    number: 1,
    title: "No backward compatibility",
    summary: "Pre-release software. No shims, no legacy aliases, no deprecation warnings. If an API evolves, update all consumers cleanly.",
    rationale: "Prevents code bloat and architectural drift."
  },
  {
    number: 2,
    title: "DRY (Don't Repeat Yourself)",
    summary: "Reuse before you write. Search packages and existing utilities before introducing new abstractions.",
    rationale: "Keeps the surface area minimal and maintainable."
  },
  {
    number: 3,
    title: ".astro holds no logic",
    summary: "All database interactions, queries, mutations, and domain calculations live in domain models (e.g., modules/core/models/) or action handlers (actions.ts). .astro files only handle template rendering and prop pass-through.",
    rationale: "Guarantees clean presentation, testability, and portability across edge renderers."
  },
  {
    number: 4,
    title: "Vertical-slice modules",
    summary: "Application code is encapsulated in feature folders (modules/*). Features only import from foundation spine (modules/core/) or @stnd/* packages. Sibling feature modules must NEVER import from each other directly, and the foundation (core) must NEVER import a feature module either: when the shell needs a feature's UI, it opens a hook zone (<Hook zone=\"core:name\" />) and the feature fills it from its manifest. A dependency is not only an import: calling a sibling's Astro action or fetching its API route is one too. See stnd.build/manual/diagnostic/foundation-imports-feature and cross-module-call.",
    rationale: "Allows features to be enabled, disabled, or extracted without cascading breakages."
  },
  {
    number: 5,
    title: "src/ minimal",
    summary: "Application code lives in modules/. src/ is kept completely minimal, acting only as the Astro entry point.",
    rationale: "Keeps the architecture modular and declarative via index.module.js."
  },
  {
    number: 6,
    title: "Agent Lock",
    summary: "Never touch lines marked `// @agents lock true` without explicit permission from Francis.",
    rationale: "Protects critical runtime or security boundaries."
  },
  {
    number: 7,
    title: "Fatal Errors",
    summary: "Every fatal error must document a page on stnd.build.",
    rationale: "Self-healing documentation for developers and AI."
  },
  {
    number: 8,
    title: "Build & Secrets",
    summary: "Always verify changes with `pnpm build`. Secrets must never be committed to wrangler.toml (use .dev.vars locally, `wrangler secret put` in production).",
    rationale: "Prevents edge build breakage and credential leaks."
  },
  {
    number: 9,
    title: "Packages hold only what every consumer needs",
    summary: "One app's reality (its domain, URLs, policies, names) stays in the app. Code moves into packages/ when a second app needs it, never before. Shared code is source-agnostic: apps declare their intent, the framework never guesses it.",
    rationale: "Prevents assumption bleed: one app's reality baked into shared code silently breaks every other consumer."
  }
];

export const CONVENTIONS = {
  markdown: {
    rule: "Never hard-wrap lines in any .md file.",
    detail: "Write each paragraph as a single continuous line. Only break for headings, list items, code blocks, tables, or intentional new paragraphs. In Obsidian, hard line breaks render as <br> and break the layout."
  },
  components: {
    rule: "Vanilla First: Components must be as close to semantic vanilla HTML as possible.",
    philosophy: "The Standard framework (@stnd/styles) already styles native HTML elements (buttons, inputs, select, dialog, table, typography, cards). Avoid custom CSS. Use semantic HTML first, standard utilities for layout, and keep custom <style> blocks minimal or non-existent. Forbid redundancy with the framework.",
    button: {
      default: "A `button` is the primary action by default. There is NO `.primary` class.",
      variants: [".accent", ".outline", ".ghost", ".link", ".destructive", ".icon"],
      notes: "`.secondary` was renamed `.accent`. Buttons always live in a card's `footer` or a `.btn-group`, never loose in a body. Never re-declare border-radius, padding, or font-family on buttons."
    },
    card: {
      structure: "`article.card` with an optional `header` (title + icon outside heading sized 1cap x 1cap), a plain `div` for body (explanatory text goes here, never in header), and optional `footer` (.flex-right / .flex-left)."
    },
    semanticPurity: {
      rule: "Native First: Zero tag-duplicating or redundant classes across all HTML.",
      detail: "Every class must have a structural reason that native HTML5, ARIA attributes, or component-scoped CSS cannot express more cleanly. Never duplicate tag names in classes (`<main>` without `*-main`, `<nav>` without `*-nav`, `<header>` without `*-header`, `<dialog>` without `*-dialog`). Style elements directly in scoped CSS and use native attributes (`aria-*`, `data-*`, `disabled`, `open`) for state."
    },
    main: {
      rule: "Clean semantic `<main>` without tag-duplicating classes.",
      detail: "<main> is unique and semantic per page. Never add BEM-style redundant classes like `.studio-main`, `.page-main`, or `.main-content`. Use framework intention classes (`.prose`, `.rhythm`, `.canvas`) or style `main` directly in scoped CSS."
    },
    noEmoji: "No emoji in the interface: use the brand mark or an icon (@stnd/icon)."
  },
  styling: {
    rule: "Vanilla First, zero literal colors, and zero framework redundancy.",
    singleSourceOfTruth: {
      rule: "Single Source of Truth per Element: Utilities OR Scoped Style, never a muddy mix.",
      detail: "An element's styling comes from one place only: Mode A (100% Utilities directly in HTML) or Mode B (100% Scoped CSS in <style>). When requirements exceed what utilities cleanly provide, remove all utility classes from that element and declare 100% of its layout and styling inside <style>."
    },
    vanillaFirst: "Rely on @stnd/styles base elements. Do not author custom CSS that re-implements what the framework or utility classes (.flex, .grid-12, .items-center, .gap-*, .text-meta) already provide.",
    colors: "No hex (#...), rgb(), rgba(), or hsl(). Use semantic roles (--color-foreground, --color-muted, --color-surface, --color-hover, --color-on-accent, --color-error/warning/success) and derive tints with `color-mix(in oklch, var(--color-x) 10%, transparent)`.",
    typography: "No hardcoded font-family or font-size in pixels/points. Use Swiss scale tokens (--font-sans, --font-mono, --text-title, --text-body, --text-meta) or typography utility classes.",
    spacing: "Use --space-N / --space-dN (multiples/divisions of baseline), --radius, --radius-sm, --radius-lg, --font-*, --z-*.",
    fallbacks: "A `var(--x, fallback)` on a framework token is a smell. If it exists the fallback is dead code; if not, the name is invented. Missing tokens are framework gaps to add to @stnd/styles, not local ad-hoc variables.",
    cdns: "The code the framework ships to a visitor loads nothing from a third party: scripts, fonts and assets are self-hosted or come from @stnd/* packages (and npm dependencies bundled by Vite). Two things are NOT covered: content an author chooses (a note's `styles:` frontmatter, a Google Font in its CSS — the file is theirs, the CSP allows the font hosts), and development tools that preview on request (the Workshop's Google Fonts field)."
  }
};
