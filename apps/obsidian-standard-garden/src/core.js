// The garden's sync core, shared with the `garden` command line tool: one
// standard for what is published, how dates are written and what "the same
// note" means. It is bundled into the plugin at build time, so the plugin and
// the CLI cannot drift apart. Required lazily so tools that load this file
// without running the plugin do not pay for it.
let core;
module.exports = new Proxy(
  {},
  {
    get(_, key) {
      core = core || require("../../garden-cli/src/core/index.js");
      return core[key];
    },
  },
);
