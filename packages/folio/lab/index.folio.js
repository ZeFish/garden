/**
 * Core Lab plugin
 * Injects the StandardLab bundle for design token inspection and debugging.
 */
export default {
  id: "lab-core",
  name: "Lab Core",
  description: "Loads the StandardLab bundle for inspector/debug tools.",

  // Utilise notre système de scripts pour le bundle client
  scripts: ["@stnd/lab"],
};
