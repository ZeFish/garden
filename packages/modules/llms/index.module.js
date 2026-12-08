/**
 * llms module — serves /llms.txt, the site's index for AI agents.
 *
 * Sections come from what modules declare on `stnd:agents:register`.
 * Opt-in: `moduleLoad: ["@stnd/modules/llms"]`.
 */
export default {
  id: "stnd-llms",
  name: "Stnd :: llms.txt",
  description: "Serves /llms.txt (llmstxt.org), built from the agent contract.",
  routes: [{ path: "/llms.txt", entrypoint: "./route.js" }],
};
