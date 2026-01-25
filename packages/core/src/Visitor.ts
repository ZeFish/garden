import Log from "@stnd/log";
import type { StandardRoot } from "./StandardRoot.js";
import type { APIContext } from "astro";

const log = Log({ scope: "Visitor" });

export interface VisitorData {
    id: number;
    username?: string;
    email?: string;
    role?: string;
    tier?: string;
    isAnonymous?: boolean;
    preferences?: any;
    [key: string]: any;
}

export default class Visitor {
    public raw: VisitorData;
    protected root?: StandardRoot;

    constructor(raw: VisitorData, root?: StandardRoot) {
        this.raw = raw;
        this.root = root;
    }

    /**
     * FACTORY: Create a Visitor within the Root context
     * This is a stub implementation that should be overridden or improved
     * by the specific app implementation if needed, but here we provide
     * the basic "Anonymous" or "Auth" structure.
     */
    static async fromUrl(root: StandardRoot, context: APIContext): Promise<Visitor> {
        // Basic implementation for now - defaulting to Anonymous
        // The full auth logic involves DB access which we can add later
        // or we can copy the logic from the app.
        // For now, let's keep it simple to get the structure right.

        const { cookies } = context;
        // Real implementation would check session/jwt here.

        // Return anonymous visitor
        return new Visitor({
            id: 1,
            username: "anonymous",
            tier: "anonymous",
            isAnonymous: true
        }, root);
    }
}
