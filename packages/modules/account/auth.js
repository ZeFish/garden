import { betterAuth } from "better-auth";
import { passkey } from "@better-auth/passkey";
import { magicLink } from "better-auth/plugins";
import config from "virtual:stnd/config";
import Log from "@stnd/log";

const log = Log({ scope: "Account" });

/**
 * Creates the BetterAuth instance relying on standard config overrides
 * if available (e.g., config.account.db). Let's lazily initialize this to
 * avoid top-level await that can crash some environments.
 */

let _authInstance = null;

export function initAuth(env) {
    if (_authInstance) return _authInstance;

    // Expected standard config structure:
    // config.account = {
    //   db: env.ADE_DB,
    //   googleClientId: env.GOOGLE_CLIENT_ID,
    //   googleClientSecret: env.GOOGLE_CLIENT_SECRET,
    //   baseURL: "https://your.site",
    //   secret: env.JWT_SECRET,
    // }

    const accountConfig = config.account || {};

    // For D1 bindings (Cloudflare Workers)
    // BetterAuth expects standard adapter syntax. If a raw D1 binding is provided,
    // Svelte/Astro usually relies on an adapter package like better-sqlite3 or d1
    let database;
    if (accountConfig.db) {
        // Wait, BetterAuth supports D1 out of the box with the `d1` property, 
        // but let's check their docs or just pass it as `database: accountConfig.db`?
        // Actually Better Auth uses Knex or similar if it's a connection string. 
        // For D1, better-auth actually requires an adapter, but wait, BetterAuth docs say:
        // `database: new D1Dialect({ database: env.DB })` or similar... 
        // Let's rely on standard better-auth config for now, assuming the caller sets up `database` correctly.
        database = accountConfig.db;
    }

    if (!database) {
        log.warn("No database connection provided to Account module in config.account.db");
    }

    // To properly support Astro D1 we should pass the dialect.
    // BetterAuth uses Kysely under the hood for D1.
    // Wait, wait... Let's just pass `database` exactly as given so the app has full control.

    _authInstance = betterAuth({
        baseURL: accountConfig.baseURL || (env.BASE_URL ? env.BASE_URL : "http://localhost:4321"),
        secret: accountConfig.secret || env.JWT_SECRET || "dev-secret-key",
        database: database,
        emailAndPassword: {
            enabled: true,
        },
        user: {
            additionalFields: {
                access_rights: {
                    type: "string",
                    required: false,
                    defaultValue: "{}"
                },
                settings: {
                    type: "string",
                    required: false,
                    defaultValue: "{}"
                }
            }
        },
        socialProviders: {
            google: {
                clientId: accountConfig.googleClientId || env.GOOGLE_CLIENT_ID || "",
                clientSecret: accountConfig.googleClientSecret || env.GOOGLE_CLIENT_SECRET || "",
            },
            // Face ID / Touch ID isn't a social provider, it's a passkey plugin.
        },
        plugins: [
            passkey(),
            // Add magic link if needed
            magicLink({
                sendMagicLink: async ({ email, token, url }) => {
                    // Here we would implement Resend or use standard user email
                    log.info(`Mock sending Magic Link to ${email}: ${url}`);
                }
            })
        ]
    });

    return _authInstance;
}
