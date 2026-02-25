/**
 * Scroll Wrappers Module
 * Client script lives in @stnd/client — manifest registered here.
 */
export default {
  id: "stnd-scroll-wrappers",
  name: "Stnd :: Client :: Scroll Wrappers",
  scripts: [{ src: "@stnd/client/scroll-wrappers", init: "initScrollWrappers", refresh: "refreshScrollWrappers" }],
};
