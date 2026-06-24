/**
 * Core Themes Module
 * Loads individual theme folios so their fonts and styles are registered via the module system.
 *
 * Reason: loading the theme folios (instead of a single aggregated stylesheet)
 * ensures each theme's `dependencies` (fonts) are processed and available when
 * the theme is applied.
 */
export default {
  id: "stnd-fonts",
  name: "Stnd :: Fonts",
  description: "Loads all shipped font",

  // Declare module-level dependencies so the loader will import each theme folio.
  // Each theme folio in packages/themes/<name>/ has its own `styles` and `dependencies`
  // (e.g. font folios) and should be loaded via `dependencies` here.
  dependencies: [
    // Fonts
    "@stnd/fonts/andika",
    "@stnd/fonts/atkinson-hyperlegible-mono",
    "@stnd/fonts/atkinson-hyperlegible-next",
    "@stnd/fonts/avant-garde-pro",
    "@stnd/fonts/avenir-next",
    "@stnd/fonts/bauhaus-pro",
    "@stnd/fonts/berkeley-mono",
    "@stnd/fonts/bookerly",
    "@stnd/fonts/brixton",
    "@stnd/fonts/calsans",
    "@stnd/fonts/cargo-arizona",
    "@stnd/fonts/cargo-diatype",
    "@stnd/fonts/cargo-diatype-widths",
    "@stnd/fonts/cargo-marist",
    "@stnd/fonts/cargo-monument-grotesk",
    "@stnd/fonts/cargo-synt",
    "@stnd/fonts/courier-prime",
    "@stnd/fonts/din-condensed",
    "@stnd/fonts/eb-garamond",
    "@stnd/fonts/fern",
    "@stnd/fonts/forrest",
    "@stnd/fonts/fraunces",
    "@stnd/fonts/futura-now",
    "@stnd/fonts/gnomon",
    "@stnd/fonts/gorton-perfected",
    "@stnd/fonts/graveur",
    "@stnd/fonts/helvetica-mono",
    "@stnd/fonts/helvetica-now",
    "@stnd/fonts/herbus",
    "@stnd/fonts/ia-writer",
    "@stnd/fonts/ibm-plex",
    "@stnd/fonts/instrument-sans",
    "@stnd/fonts/instrument-serif",
    "@stnd/fonts/inter",
    "@stnd/fonts/jimmy",
    "@stnd/fonts/joly",
    "@stnd/fonts/kalice",
    "@stnd/fonts/lexend",
    "@stnd/fonts/literata",
    "@stnd/fonts/maine",
    "@stnd/fonts/maple",
    "@stnd/fonts/marauder",
    "@stnd/fonts/monaspace-xenon",
    "@stnd/fonts/monolisa",
    "@stnd/fonts/monosten",
    "@stnd/fonts/national-park",
    "@stnd/fonts/newsreader",
    "@stnd/fonts/oktah",
    "@stnd/fonts/opendyslexic",
    "@stnd/fonts/quicksand",
    "@stnd/fonts/sohne",
    "@stnd/fonts/source-serif-4",
    "@stnd/fonts/souvenir-mono",
    "@stnd/fonts/tiempos-headline",
    "@stnd/fonts/univers-next",
    "@stnd/fonts/wonder",
  ],
};
