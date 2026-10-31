/**
 * Standard Framework — Cookbook Recipes
 *
 * Exposes the progressive recipes from micro-patterns to full systems.
 */

export const COOKBOOK_RECIPES = {
  patterns: {
    slug: "ui-patterns",
    order: 1,
    title: "Vanilla-First UI Patterns",
    level: "Atomic / Micro",
    description: "Copy-paste HTML patterns (cards, switches, metric grids, profile pills) built strictly with semantic HTML and CSS utilities — zero JS.",
    command: null,
    url: "https://stnd.build/manual/cookbook/ui-patterns"
  },
  landing: {
    slug: "landing-page",
    order: 2,
    title: "Landing Page Recipe",
    level: "Single-Page",
    description: "High-impact showcase layout with Swiss 12-column grid hero, feature columns, and live typography specimen.",
    command: "stnd new my-product --template landing",
    url: "https://stnd.build/manual/cookbook/landing-page"
  },
  blog: {
    slug: "personal-blog",
    order: 3,
    title: "Personal Blog Recipe",
    level: "Multi-Page",
    description: "Clean publishing platform with Markdown posts, reading time calculation, tag filtering, and book-quality reading rhythm.",
    command: "stnd new my-blog --template blog",
    url: "https://stnd.build/manual/cookbook/personal-blog"
  },
  "add-anything": {
    slug: "add-anything",
    order: 4,
    title: "Add Anything to Standard",
    level: "Advanced / Module",
    description: "How to add custom or licensed fonts, local themes, UI components, routes, and hooks in ./modules/ without touching framework source code.",
    command: "stnd module <module-name>",
    url: "https://stnd.build/manual/cookbook/add-anything"
  },
  garden: {
    slug: "digital-garden",
    order: 5,
    title: "Digital Garden Recipe",
    level: "Full System",
    description: "Exploratory knowledge base with bidirectional wiki-links, automated backlinks aggregation, and vault synchronization.",
    command: "stnd new my-garden --template garden",
    url: "https://stnd.build/manual/cookbook/digital-garden"
  },
  intention: {
    slug: "custom-intention",
    order: 6,
    title: "Custom SCSS Intention Recipe",
    level: "Craft / Styles",
    description: "Architectural blueprint for bespoke typographic intentions and design tokens using SCSS, OKLCH ladders, and 1rlh harmonics.",
    command: "stnd module intention-<name>",
    url: "https://stnd.build/manual/cookbook/custom-intention"
  },
  photo: {
    slug: "photo-story",
    order: 7,
    title: "Photo Essay & Visual Story Recipe",
    level: "Media / Editorial",
    description: "High-fidelity visual storytelling, responsive zero-JS multi-column galleries, and EXIF metadata inspired by Reveal Story mode.",
    command: "stnd new my-photo-story --template photo",
    url: "https://stnd.build/manual/cookbook/photo-story"
  }
};

export function getCookbookRecipe(slugOrKey) {
  if (!slugOrKey) return Object.values(COOKBOOK_RECIPES);
  const q = slugOrKey.toLowerCase();
  for (const [key, recipe] of Object.entries(COOKBOOK_RECIPES)) {
    if (key === q || recipe.slug === q || recipe.title.toLowerCase().includes(q)) {
      return recipe;
    }
  }
  return null;
}
