/**
 * Keyboard Module
 * Client script lives in @stnd/client — manifest registered here.
 */
export default {
  id: "stnd-keyboard",
  name: "Stnd :: Client :: Keyboard",
  scripts: [{ src: "@stnd/client/keyboard", init: "initKeyboard" }],
};
