/**
 * E-Ink Module
 * Client script lives in @stnd/client — manifest registered here.
 */
export default {
  id: "stnd-eink",
  name: "Stnd :: Client :: E-Ink",
  scripts: [{ src: "@stnd/client/eink", init: "initEInk" }],
};
