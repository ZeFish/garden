import { atom } from "nanostores";
import Log from "@stnd/log";

const log = Log({ scope: "User" });

// ============================================================================
// AUTH STORE (Canonical — used by all Standard apps)
// ============================================================================

export const userStore = atom(null);
export const sessionStore = atom(null);

/**
 * Set the authenticated user.
 * Dispatches "user-login" + legacy "visitor-login" events.
 */
export function setUser(user, session = null) {
    log.info("Set user:", user?.email || user?.username || user?.id);
    userStore.set(user);
    sessionStore.set(session);

    if (typeof window !== "undefined" && user) {
        window.dispatchEvent(new CustomEvent("user-login", { detail: user }));
        window.dispatchEvent(new CustomEvent("visitor-login"));
    }
}

/**
 * Clear the authenticated user (logout).
 * Dispatches "user-logout" + legacy "visitor-logout" events.
 */
export function clearUser() {
    log.info("Clear user");
    userStore.set(null);
    sessionStore.set(null);

    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("user-logout"));
        window.dispatchEvent(new CustomEvent("visitor-logout"));
    }
}

/**
 * Check if the current store holds an authenticated user.
 * Works for both stnd.gd shape (id !== "anonymous-system-user")
 * and ADE shape (isAuthenticated === true).
 */
export function isAuthenticated() {
    const user = userStore.get();
    if (!user) return false;
    if (user.isAuthenticated === true) return true;
    if (user.id && user.id !== "anonymous-system-user") return true;
    return false;
}

// Expose on window for backward compat and debugging
if (typeof window !== "undefined") {
    window.setUser = setUser;
    window.clearUser = clearUser;
    // Legacy names (stnd.gd)
    window.setVisitor = (v) => setUser(v);
    window.clearVisitor = () => clearUser();
}

// ============================================================================
// USER CLASS (Generic shared logic)
// ============================================================================

export default class User {
    constructor(raw) {
        this.raw = raw;
    }

    /**
     * Check if user has access to a specific resource (e.g. formation slug).
     *
     * Uses the generic `access_rights` JSON field stored on the User model.
     */
    hasAccessTo(slug) {
        if (this.raw?.role === "admin") return true;

        const rights = this.raw?.access_rights;
        if (typeof rights === "string") {
            try {
                const parsed = JSON.parse(rights);
                return !!parsed[slug];
            } catch (e) { return false; }
        } else if (rights && typeof rights === "object") {
            return !!rights[slug];
        }

        return false;
    }

    // ==========================================================================
    // STATIC FACTORIES
    // ==========================================================================

    /**
     * Resolve User from Astro locals (placed by middleware)
     */
    static fromLocals(locals) {
        if (locals?.user) {
            return new User(locals.user);
        }
        return null;
    }
}
