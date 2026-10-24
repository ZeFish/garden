/**
 * Core Themes Module
 * Loads the official Core theme folios (`@stnd/themes/*`) so their styles and
 * open-source font dependencies are registered via the module system.
 */
export default {
  id: "stnd-themes",
  name: "Stnd :: Themes",
  description:
    "Loads Core theme folios so each can register styles & open-source font dependencies.",

  dependencies: [
    // Classical editorial temperaments
    "@stnd/themes/international",
    "@stnd/themes/book",
    "@stnd/themes/editorial",
    "@stnd/themes/humanist",
    "@stnd/themes/academic",
    "@stnd/themes/documentation",
    "@stnd/themes/mono",

    // System, environment & accessibility
    "@stnd/themes/macos",
    "@stnd/themes/eink",
    "@stnd/themes/contrast",
    "@stnd/themes/dyslexia",
    "@stnd/themes/calm",
  ],
};
