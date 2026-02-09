/**
 * Core Design plugin
 *
 * Injects the Standard design stylesheet as a plugin-provided root style.
 */
export default {
  id: "stnd-styles",
  name: "Stnd :: Styles",
  description: "Loads the Standard design stylesheet.",
  styles: ["@stnd/styles/standard.scss"],
};
