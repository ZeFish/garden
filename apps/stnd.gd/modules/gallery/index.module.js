/**
 * 🖼️ Gallery Module
 *
 * Provides interactive photo selection, hover rings, multi-select shortcuts,
 * and a floating batch ZIP download toolbar for notes with `type: gallery` or `type: photo`.
 *
 * Completely decoupled: hooks into `note:render` pipeline without `press` needing to know about `type: gallery`.
 */
export default {
  id: "gallery",
  name: "Gallery Type Module",
  description: "Interactive photo selection & batch ZIP download for type: gallery notes.",
  scripts: ["./gallery-client.ts"],
  styles: ["./styles.css"],
  hooks: {
    "note:render": [{ action: "./server/gallery-hook.ts", server: true }],
  },
};
