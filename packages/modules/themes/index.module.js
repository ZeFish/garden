/**
 * Core Themes Module
 * Loads individual theme folios so their fonts and styles are registered via the module system.
 *
 * Reason: loading the theme folios (instead of a single aggregated stylesheet)
 * ensures each theme's `dependencies` (fonts) are processed and available when
 * the theme is applied.
 */
export default {
  id: "stnd-themes",
  name: "Stnd :: Themes",
  description:
    "Loads all shipped theme folios so each can register styles & font dependencies.",

  // Declare module-level dependencies so the loader will import each theme folio.
  // Each theme folio in packages/themes/<name>/ has its own `styles` and `dependencies`
  // (e.g. font folios) and should be loaded via `dependencies` here.
  dependencies: [
    "@stnd/themes/paper",
    "@stnd/themes/swiss",
    "@stnd/themes/forest",
    "@stnd/themes/kernel",
    "@stnd/themes/frank",
    "@stnd/themes/clean",
    "@stnd/themes/book",
    "@stnd/themes/venetian",
    "@stnd/themes/academic",
    "@stnd/themes/editorial",
    "@stnd/themes/eink",
    "@stnd/themes/gallery",
    "@stnd/themes/humanist",
    "@stnd/themes/international",
    "@stnd/themes/technical",
    "@stnd/themes/dev",
    "@stnd/themes/adrien",
    "@stnd/themes/mono",
    "@stnd/themes/reveal",
    // Experimental variants (now promoted into the main themes folder)
    "@stnd/themes/blueprint",
    "@stnd/themes/claude",
    "@stnd/themes/newspaper",
    "@stnd/themes/baroque",
    "@stnd/themes/botanist",
    "@stnd/themes/chalky",
    "@stnd/themes/occult",
    "@stnd/themes/system",
    "@stnd/themes/calm",
    "@stnd/themes/dyslexia",
    "@stnd/themes/contrast",
    // Vault-originated themes (migrated from cssclasses)
    "@stnd/themes/apex",
    "@stnd/themes/avantgarde",
    "@stnd/themes/manifeste",
    "@stnd/themes/reflexion",
    "@stnd/themes/documentation",
    // stnd.build's own identity — 1970s graphic-standards-manual (NASA/EPA)
    "@stnd/themes/federal",
  ],
};
