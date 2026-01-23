/**
 * Core Lab plugin
 * Injects the StandardLab bundle for design token inspection and debugging.
 */
export default {
  id: "lab-core",
  name: "Lab Core",
  description: "Loads the StandardLab bundle for inspector/debug tools.",
  scripts: ["@stnd/astro/lab"],
};
