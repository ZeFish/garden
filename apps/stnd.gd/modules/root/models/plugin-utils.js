/**
 * Module Utilities
 * 
 * Shared helpers for checking module permissions and capabilities.
 */

/**
 * Check if a module is allowed for the current visitor
 *
 * @param {Object} module - The module object
 * @param {Object} visitor - The visitor/user object
 * @returns {boolean} - True if the module is allowed
 */
export const isModuleAllowed = (module, visitor) => {
    if (!module.restrictions) return true;

    const tier = visitor?.tier || "anonymous";
    const role = visitor?.role;

    if (module.restrictions.tiers && module.restrictions.tiers.length > 0) {
        if (!module.restrictions.tiers.includes(tier)) {
            return false;
        }
    }

    if (module.restrictions.roles && module.restrictions.roles.length > 0) {
        if (!role) return false;
        if (!module.restrictions.roles.includes(role)) {
            return false;
        }
    }

    return true;
};
