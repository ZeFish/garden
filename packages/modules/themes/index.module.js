const isDev = process.env.NODE_ENV !== "production";

/**
 * Core Themes Module
 * Loads individual theme folios so their fonts and styles are registered via the module system.
 *
 * Production: macOS + the 6 official Garden temperaments (international, documentation,
 * humanist, editorial, academic, gallery), plus mono, book and forest.
 * Development: full suite of experimental and vault-originated themes.
 */
export default {
  id: "stnd-themes",
  name: "Stnd :: Themes",
  description:
    "Loads theme folios so each can register styles & font dependencies.",

  dependencies: [
    // Production themes: macOS + Garden official temperaments (10 themes)
    "@stnd/themes/macos",
    "@stnd/themes/international",
    "@stnd/themes/documentation",
    "@stnd/themes/humanist",
    "@stnd/themes/editorial",
    "@stnd/themes/academic",
    "@stnd/themes/gallery",
    "@stnd/themes/mono",
    "@stnd/themes/book",
    "@stnd/themes/forest",
    "@stnd/themes/frank",
    "@stnd/themes/candy",
    "@stnd/themes/pulp",

    // Dev-only / experimental variants (excluded in production)
    ...(isDev
      ? [
          "@stnd/themes/kernel",
          "@stnd/themes/venetian",
          "@stnd/themes/eink",
          "@stnd/themes/dev",
          "@stnd/themes/reveal",
          "@stnd/themes/blueprint",
          "@stnd/themes/claude",
          "@stnd/themes/chalky",
          "@stnd/themes/occult",
          "@stnd/themes/calm",
          "@stnd/themes/dyslexia",
          "@stnd/themes/contrast",
          "@stnd/themes/apex",
          "@stnd/themes/avantgarde",
          "@stnd/themes/manifeste",
          "@stnd/themes/federal",

        ]
      : []),
  ],
};
