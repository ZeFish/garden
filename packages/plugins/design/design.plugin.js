/**
 * Core Design plugin
 *
 * Injects the Standard design stylesheet as a plugin-provided root style.
 */
export default {
  id: "design-core",
  name: "Design Core",
  description: "Loads the Standard design stylesheet.",
  styles: ["../../design/standard.scss"],
};
