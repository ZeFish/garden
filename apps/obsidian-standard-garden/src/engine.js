// The garden's sync engine, shared with the `garden` command line tool. All the
// sync decisions and actions live there; the plugin supplies a folder (see
// features/garden/obsidian-folder.js) and shows the result. Bundled at build time.
let engine;
module.exports = new Proxy(
  {},
  {
    get(_, key) {
      engine = engine || require("../../garden-cli/src/engine/index.js");
      return engine[key];
    },
  },
);
