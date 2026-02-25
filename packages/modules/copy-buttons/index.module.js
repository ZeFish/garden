/**
 * Copy Buttons Module
 * Client script lives in @stnd/client — manifest registered here.
 */
export default {
  id: "stnd-copy-buttons",
  name: "Stnd :: Client :: Copy Buttons",
  scripts: [{ src: "@stnd/client/copy-buttons", init: "initCopyButtons", refresh: "refreshCopyButtons" }],
};
