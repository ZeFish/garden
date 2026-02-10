/**
 * Folio Utilities
 * 
 * Shared helpers for checking folio permissions and capabilities.
 */

/**
 * Check if a folio is allowed for the current visitor
 *
 * @param {Object} folio - The folio object
 * @param {Object} visitor - The visitor/user object
 * @returns {boolean} - True if the folio is allowed
 */
export const isFolioAllowed = (folio, visitor) => {
    if (!folio.restrictions) return true;

    const tier = visitor?.tier || "anonymous";
    const role = visitor?.role;

    if (folio.restrictions.tiers && folio.restrictions.tiers.length > 0) {
        if (!folio.restrictions.tiers.includes(tier)) {
            return false;
        }
    }

    if (folio.restrictions.roles && folio.restrictions.roles.length > 0) {
        if (!role) return false;
        if (!folio.restrictions.roles.includes(role)) {
            return false;
        }
    }

    return true;
};
