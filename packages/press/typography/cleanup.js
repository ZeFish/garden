/**
 * Typography Plugin: HTML Cleanup
 *
 * Removes empty block-level tags left behind by other transformations
 * (e.g. Obsidian callouts that had no text content, or paragraphs
 * that only contained directives stripped by earlier plugins).
 *
 * Runs last so all other plugins have had their pass first.
 *
 * @plugin typography-cleanup
 * @stage post
 */

export const detect = () => true;

export const transform = (html) =>
  html.replace(/<(p|div|span|li|ul|ol)(?![^>]*stnd-preserve)[^>]*>\s*<\/\1>/g, "");

export const metadata = {
  name: "HTML Cleanup",
  id: "typography-cleanup",
  description: "Removes empty block tags left by other transformations",
  version: "1.0.0",
  stage: "post",
  priority: 100,
  locale: "all",
};
