/**
 * Typography Plugin: Obsidian Comments
 * 
 * Removes Obsidian-style %% comments from markdown content.
 * 
 * **Why this matters**: Obsidian users use %%...%% for inline comments and notes
 * that should not appear in published content. This plugin strips them cleanly
 * before rendering, maintaining the flow of published text.
 * 
 * **Example**:
 * Input:  "This is public %%this is private%% text"
 * Output: "This is public  text"
 * 
 * @plugin typography-obsidian-comments
 * @stage pre
 */

/**
 * Detector: Always run (Obsidian comments might exist anywhere)
 * @returns {boolean} - Always true
 */
export const detect = () => true;

/**
 * Transform: Strip %% comments from content
 * @param {string} text - Raw markdown content
 * @returns {string} - Content with comments removed
 */
export const transform = (text) => {
  // Remove %%...%% patterns (including multiline)
  // The [\s\S] pattern matches any character including newlines
  return text.replace(/%%[\s\S]*?%%/g, '');
};

/**
 * Plugin metadata
 */
export const metadata = {
  name: 'Obsidian Comments',
  id: 'typography-obsidian-comments',
  description: 'Removes Obsidian-style %% comments from content before rendering',
  version: '1.0.0',
  stage: 'pre',     // Run before markdown parsing
  priority: 5,      // Run early in the pipeline
  locale: 'all',    // Works for all languages
};
