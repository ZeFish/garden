/**
 * Where people are sent to get the Obsidian plugin.
 *
 * Until Obsidian's directory accepts the plugin, `obsidian://show-plugin?id=standard-garden`
 * opens a "plugin not found" screen, so the site points at the repository, which
 * explains how to install it by hand. The day the plugin is listed, change
 * these two values and every page follows.
 */
export const OBSIDIAN_PLUGIN_URL =
  "https://github.com/ZeFish/obsidian-standard-garden#-installation";

/** True while the link opens Obsidian itself (the directory listing) rather than a web page. */
export const OBSIDIAN_PLUGIN_IN_DIRECTORY = false;
