/**
 * Core Themes Module
 * Loads individual theme folios so their fonts and styles are registered via the module system.
 *
 * Full suite of Standard themes & temperaments compiled into the bundle.
 */
export default {
  id: "stnd-themes",
  name: "Stnd :: Themes",
  description:
    "Loads theme folios so each can register styles & font dependencies.",

  dependencies: [
    // Production themes: macOS + Garden official temperaments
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
    "@stnd/themes/maker",

    // Full suite of Standard themes & temperaments
    "@stnd/themes/federal",
    "@stnd/themes/blueprint",
    "@stnd/themes/claude",
    "@stnd/themes/dev",
    "@stnd/themes/venetian",
    "@stnd/themes/eink",
    "@stnd/themes/contrast",
    "@stnd/themes/calm",
    "@stnd/themes/reveal",
    "@stnd/themes/chalky",
    "@stnd/themes/occult",
    "@stnd/themes/dyslexia",
    "@stnd/themes/apex",
    "@stnd/themes/avantgarde",
    "@stnd/themes/manifeste",
    "@stnd/themes/avelo",
    "@stnd/themes/2064",
  ],
};
