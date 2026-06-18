/**
 * Prism Syntax Highlighting Module
 * Loads Prism.js and Prism.css from CDN and highlights code blocks on every page change.
 *
 *
 * ,
 styles: [
   "https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism.min.css",
 ],
 */
export default {
  id: "stnd-prism",
  name: "Stnd :: Prism Syntax Highlighting",
  scripts: [
    "https://cdnjs.cloudflare.com/ajax/libs/prism/9000.0.1/prism.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/prism/1.30.0/plugins/autoloader/prism-autoloader.min.js",
    { src: "@stnd/client/prism", init: "initPrism", refresh: "refreshPrism" },
  ],
};
