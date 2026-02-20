/**
 * Account Module Manifest
 *
 * Exposes BetterAuth authentication via the Standard Module System.
 * Handles routes, middleware, and exports the User model.
 */
export default {
    id: "stnd-account",
    name: "Stnd :: Account",
    description: "User authentication, Google OAuth, and Passkeys support using BetterAuth.",
    routes: [
        {
            path: "/api/auth/[...all]",
            entrypoint: "./route.js",
        },
    ],
    middleware: [
        {
            entrypoint: "./middleware.js",
            order: -100, // Run early
        },
    ],
    optimizeDeps: [
        "better-auth",
        "better-auth/db",
        "better-auth/plugins",
        "@better-auth/passkey",
        "kysely",
        "kysely-d1",
        "@better-auth/kysely-adapter",
    ],
    store: {
        // Allows `import { User } from "virtual:standard/store"` if needed
        // Assuming we'll export it from models/User.js
        User: "./models/User.js",
    },
    aliases: {
        // Allows `import { auth } from "@stnd/account/auth"`
        "@stnd/account/auth": "./auth.js",
        "@stnd/account/client": "./client.js",
        "@stnd/account/models": "./models",
        "@stnd/account/ui": "./ui",
        "@stnd/account/views": "./views",
    },
    hooks: {
        "launcher:view": [
            {
                trigger: "::login",
                component: "./views/LoginView.svelte",
                meta: {
                    title: "Login / Register",
                    desc: "Open authentication view",
                    icon: "ph:sign-in",
                    size: { width: "standard", height: "standard" },
                },
            },
            {
                trigger: "::account-settings",
                component: "./views/AccountSettingsView.svelte",
                meta: {
                    title: "Account Settings",
                    desc: "Manage your profile and security",
                    icon: "ph:user-circle-gear",
                    size: { width: "wide", height: "tall" },
                },
            },
        ],
        "launcher:action": [
            {
                action: "./actions/system.js",
                meta: { label: "Account System Actions" },
            }
        ]
    }
};
