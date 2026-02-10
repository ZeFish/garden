/**
 * Core Themes Module
 * Injects the Standard theme stylesheet that defines temperament palettes and variables.
 */
export default {
  id: "stnd-themes",
  name: "Themes Core",
  description: "Loads the Standard theme stylesheet.",

  // Utilise le package de thèmes
  styles: ["@stnd/themes/standard.scss"],
};
