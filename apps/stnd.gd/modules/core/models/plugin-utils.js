/**
 * Module Utilities
 * 
 * Shared helpers for checking module permissions and capabilities.
 */

/**
 * Check if a module is allowed for the current user
 *
 * @param {Object} module - The module object
 * @param {Object} user - The user/user object
 * @returns {boolean} - True if the module is allowed
 */
export const isModuleAllowed = (module, user) => {
    if (!module.restrictions) return true;

    const tier = user?.tier || "anonymous";
    const role = user?.role;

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
