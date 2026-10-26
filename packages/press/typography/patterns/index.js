/**
 * Built-in ::patterns, grouped by theme. Each file default-exports
 * `{ name: { type, priority, handler } }` — the same shape an app declares
 * under `press.patterns` in its index.module.js.
 */
import layout from "./layout.js";
import notices from "./notices.js";
import media from "./media.js";
import components from "./components.js";

export const BUILTIN_PATTERNS = {
  ...layout,
  ...notices,
  ...media,
  ...components,
};
