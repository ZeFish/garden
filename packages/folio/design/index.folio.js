/**
 * Core Design plugin
 *
 * Injects the Standard design stylesheet as a plugin-provided root style.
 */
export default {
  id: "stnd-design",
  name: "Stnd :: Design",
  description: "Loads the Standard design stylesheet.",
  styles: ["@stnd/design"],
};
