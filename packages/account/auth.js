import { betterAuth } from "better-auth";
import { passkey } from "@better-auth/passkey";
import { magicLink } from "better-auth/plugins";
import { Kysely } from "kysely";
import { D1Dialect } from "kysely-d1";
import { createKyselyAdapter } from "@better-auth/kysely-adapter";
import config from "virtual:stnd/config";
import Log from "@stnd/log";

const log = Log({ scope: "Account" });

/**
 * Creates the BetterAuth instance relying on standard config overrides
 * if available (e.g., config.account.db). Let's lazily initialize this to
 * avoid top-level await that can crash some environments.
 */

export function initAuth(env) {
    // In Cloudflare Workers, we must be careful with singletons that capture 
    // request-bound resources (like D1 bindings). 
    // We recreate the instance if the env changes or simply return a fresh one 
    // to avoid "Cannot perform I/O on behalf of a different request".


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
    let database = accountConfig.db || env?.DB || env?.ADE_DB || env?.Garden;

    log.info(`[initAuth] Determining database. Have ADE_DB? ${!!env?.ADE_DB}. Have DB? ${!!env?.DB}. Have Garden? ${!!env?.Garden}`);
    log.info(`[initAuth] database Type: ${typeof database}`);
    if (database) {
        log.info(`[initAuth] database keys: ${Object.keys(database).join(', ')}`);
    } else {
        log.warn("No database connection provided to Account module in config.account.db");
    }

    try {
        log.info("[initAuth] Calling betterAuth(...)");
        const auth = betterAuth({
            baseURL: accountConfig.baseURL || (env.BASE_URL ? env.BASE_URL : "http://localhost:8083"),
            secret: accountConfig.secret || env.BETTER_AUTH_SECRET || env.JWT_SECRET || "dev-secret-key",
            advanced: {
                trustedOrigins: ["http://localhost:8083", "http://127.0.0.1:8083"],
                checkOrigin: false
            },
            database: {
                db: new Kysely({
                    dialect: new D1Dialect({
                        database: database,
                    }),
                }),
                type: "sqlite"
            },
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
            },
            plugins: [
                passkey({
                    rpID: env.RP_ID || "localhost",
                    rpName: "L'art d'enseigner",
                }),
                magicLink({
                    sendMagicLink: async ({ email, token, url }) => {
                        log.info(`Mock sending Magic Link to ${email}: ${url}`);
                    }
                })
            ]
        });
        log.info("[initAuth] betterAuth successfully initialized");
        return auth;
    } catch (e) {
        log.error("[initAuth] FATAL: betterAuth failed to initialize", e);
        throw e;
    }
}
