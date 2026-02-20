import { initAuth } from "@stnd/account/auth";
import { env as cfEnv } from "cloudflare:workers";

/**
 * Mock Checkout API Route Handler
 * 
 * Simulates purchasing a product (like a formation) by modifying
 * the user's `access_rights` JSON directly.
 */
export const POST = async (context) => {
    const { request, locals } = context;

    try {
        // Safe environment discovery for Astro v6 / Cloudflare
        const env = cfEnv || locals?.env || locals?.cfContext?.env || {};
        const auth = initAuth(env);

        // 1. Verify user session
        const session = await auth.api.getSession({ headers: request.headers });
        if (!session?.user) {
            return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
        }

        const body = await request.json();
        const { formationSlug } = body;

        if (!formationSlug) {
            return new Response(JSON.stringify({ error: "Missing formationSlug" }), { status: 400 });
        }

        // 2. Parse existing rights
        const user = session.user;
        let rights = {};
        if (typeof user.access_rights === "string") {
            try {
                rights = JSON.parse(user.access_rights);
            } catch (e) { }
        } else if (typeof user.access_rights === "object") {
            rights = user.access_rights || {};
        }

        // 3. Grant access directly into rights structure
        rights[formationSlug] = {
            granted_at: new Date().toISOString(),
            source: "mock_stripe",
        };

        // 4. Update User directly in DB
        const db = env.ADE_DB || env.DB || env.Garden;
        if (!db) {
            throw new Error("Database not available for update");
        }

        await db.prepare("UPDATE user SET access_rights = ?, updatedAt = ? WHERE id = ?")
            .bind(JSON.stringify(rights), Date.now(), user.id)
            .run();

        return new Response(JSON.stringify({ success: true, message: `Access granted for ${formationSlug}` }), { status: 200 });

    } catch (e) {
        console.error("Mock checkout failed:", e);
        return new Response(JSON.stringify({ error: e.message || "Failed" }), { status: 500 });
    }
};
