/**
 * Manual Module
 *
 * Shared documentation engine, source-code doc extractors (JSDoc/SCSS/Astro/Svelte),
 * search index helpers, and drop-in Astro manual components/layouts.
 *
 * Routes stay app-owned because Vite requires `import.meta.glob` literals to live
 * inside the consuming application.
 */
export default {
  id: "stnd-manual",
  name: "Stnd :: Manual",
  description:
    "Documentation engine, source-code doc extractors (JSDoc/SCSS/Astro/Svelte), search index helpers, and drop-in manual layouts.",
};
