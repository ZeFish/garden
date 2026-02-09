/**
 * Plugin Utilities
 * 
 * Shared helpers for checking plugin permissions and capabilities.
 */

/**
 * Check if a plugin is allowed for the current visitor
 *
 * @param {Object} plugin - The plugin object
 * @param {Object} visitor - The visitor/user object
 * @returns {boolean} - True if the plugin is allowed
 */
export const isPluginAllowed = (plugin, visitor) => {
    if (!plugin.restrictions) return true;

    const tier = visitor?.tier || "anonymous";
    const role = visitor?.role;

    if (plugin.restrictions.tiers && plugin.restrictions.tiers.length > 0) {
        if (!plugin.restrictions.tiers.includes(tier)) {
            return false;
        }
    }

    if (plugin.restrictions.roles && plugin.restrictions.roles.length > 0) {
        if (!role) return false;
        if (!plugin.restrictions.roles.includes(role)) {
            return false;
        }
    }

    return true;
};
