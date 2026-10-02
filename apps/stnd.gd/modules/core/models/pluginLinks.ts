/**
 * Where people are sent to get the Obsidian plugin.
 *
 * The plugin is in Obsidian's directory, so the link opens Obsidian straight on
 * its page. (Before the listing existed this pointed at the repository's install
 * instructions, because obsidian://show-plugin opens a "plugin not found" screen
 * for a plugin that is not listed.) If the plugin is ever delisted, point
 * OBSIDIAN_PLUGIN_URL back at
 * https://github.com/ZeFish/obsidian-standard-garden#-installation and set the
 * flag to false: every page follows.
 */
export const OBSIDIAN_PLUGIN_URL = "obsidian://show-plugin?id=standard-garden";

/** True while the link opens Obsidian itself (the directory listing) rather than a web page. */
export const OBSIDIAN_PLUGIN_IN_DIRECTORY = true;
