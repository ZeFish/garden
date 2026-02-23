import { atom } from "nanostores";
import Log from "@stnd/log";
import { accountClient } from "../client.js";

const log = Log({ scope: "User" });

// Store for Svelte/Nanostore reactivity if not using better-auth `useSession` directly
export const userStore = atom(null);
export const sessionStore = atom(null);

export function setUser(user, session = null) {
    log.info("Set user:", user?.email);
    userStore.set(user);
    sessionStore.set(session);
}

// In standard framework, module stores defined in manifest inject logic 
// like: import { User } from 'virtual:standard/store';
// Usually you'd default export the main entry

export default class User {
    constructor(raw) {
        this.raw = raw;
    }

    // Maintains compatibility with existing User flows logic (e.g. from apps/ade)

    /**
     * Check if user has access to a specific resource (e.g. formation slug).
     * 
     * This uses the generic `access_rights` JSON field stored on the User model.
     * While originally implemented for standard.gd and ade, this is a generic
     * pattern applicable to any Standard framework app.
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
    // STATIC FACTORIES for compatibility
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
