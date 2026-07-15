/**
 * ⬇️ Download Module
 *
 * The `::download` button — zips and downloads a note's images.
 * Fully opt-in (triggered by `::download` syntax in a note body, emitted
 * by @stnd/press), so it owns its own client behavior and styling instead
 * of being wired into the note module or its route.
 */
export default {
  id: "download",
  name: "Download",
  description: "The `::download` button — zips and downloads a note's images.",
  scripts: ["./note-download.ts"],
  styles: ["./note-download.css"],
};
