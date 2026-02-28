/**
 * @stnd/icon — Phosphor token preset module
 *
 * Loads the built-in token map (token name → ph:icon-name) as a folio module.
 * This is the default token set for Standard OS apps using Phosphor icons.
 *
 * Usage (in standard() config or moduleLoad):
 *   moduleLoad: ["@stnd/icon/ph-tokens", ...other modules]
 *
 * Apps that want a different library should create their own *.module.js
 * with an `icon.tokens` block and load it instead.
 */

import { tokens } from "./tokens.js";

export default {
  id: "stnd-icon-ph-tokens",
  name: "Stnd :: Icon (Phosphor tokens)",

  icon: {
    library: "ph",
    tokens,
  },
};
