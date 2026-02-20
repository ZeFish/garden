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
    store: {
        // Allows `import { User } from "virtual:standard/store"` if needed
        // Assuming we'll export it from models/User.js
        User: "./models/User.js",
    },
    aliases: {
        // Allows `import { auth } from "@account/auth"`
        "@account/auth": "./auth.js",
        "@account/client": "./client.js",
        "@account/models": "./models",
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
            }
        ],
        "launcher:action": [
            {
                action: "./actions/system.js",
                meta: { label: "Account System Actions" },
            }
        ]
    }
};
