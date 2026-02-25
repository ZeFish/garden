/**
 * Image Zoom Module
 * Client script lives in @stnd/client — manifest registered here.
 */
export default {
  id: "stnd-image-zoom",
  name: "Stnd :: Client :: Image Zoom",
  scripts: [{ src: "@stnd/client/image-zoom", init: "initImageZoom", refresh: "rescanImages" }],
};
